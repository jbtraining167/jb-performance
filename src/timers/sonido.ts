// Sonido de los timers. Los tonos se generan en el momento (no hay archivos que
// descargar) y se programan un poco antes de que suenen, para que sean exactos.
import type { Senal } from './motor';

const GUARDADO = 'jb.musica';
type SesionAudio = { type: string };

let contexto: AudioContext | null = null;
let salida: AudioNode;

/** Solo el iPhone deja elegir entre cortar la música o convivir con ella. */
export const eligeMusica = 'audioSession' in navigator;
export const conviveConMusica = () => localStorage.getItem(GUARDADO) === 'si';

function aplicarSesion() {
  if (!eligeMusica) return;
  // "playback" suena aunque el iPhone esté en silencio, pero pausa la música.
  // "ambient" deja la música, pero respeta el modo silencio.
  (navigator as unknown as { audioSession: SesionAudio }).audioSession.type = conviveConMusica() ? 'ambient' : 'playback';
}

export function convivirConMusica(si: boolean) {
  localStorage.setItem(GUARDADO, si ? 'si' : 'no');
  aplicarSesion();
}

/** Tiene que llamarse desde un toque: los celulares no dejan sonar nada antes. */
export function activarSonido() {
  aplicarSesion();
  if (!contexto) {
    contexto = new AudioContext();
    // El compresor permite ir al volumen máximo sin que el parlante distorsione.
    const compresor = contexto.createDynamicsCompressor();
    compresor.threshold.value = -12;
    compresor.ratio.value = 12;
    compresor.connect(contexto.destination);
    salida = compresor;
  }
  void contexto.resume();
}

export const sonidoActivado = () => contexto !== null;

/** Si una llamada o el bloqueo cortaron el audio, lo retoma. */
export function retomarSonido() {
  if (contexto && contexto.state !== 'running') void contexto.resume();
}

// Frecuencias altas: son las que mejor reproduce un celular y más se oyen en un gimnasio.
const TONOS: Record<Senal['tipo'], { hz: number; dura: number; veces: number }> = {
  cuenta: { hz: 1200, dura: 0.13, veces: 1 },
  trabajo: { hz: 2100, dura: 0.7, veces: 1 },
  descanso: { hz: 800, dura: 0.7, veces: 1 },
  fin: { hz: 2100, dura: 0.38, veces: 3 },
};

/** Programa un aviso para dentro de `segundos`. Devuelve cómo cancelarlo. */
export function programar(tipo: Senal['tipo'], segundos = 0): () => void {
  if (!contexto) return () => {};
  const { hz, dura, veces } = TONOS[tipo];
  const osciladores: OscillatorNode[] = [];
  for (let i = 0; i < veces; i++) {
    const desde = contexto.currentTime + Math.max(0, segundos) + i * (dura + 0.12);
    const volumen = contexto.createGain();
    volumen.gain.setValueAtTime(0, desde);
    volumen.gain.linearRampToValueAtTime(0.9, desde + 0.008);
    volumen.gain.setValueAtTime(0.9, desde + dura - 0.03);
    volumen.gain.linearRampToValueAtTime(0, desde + dura);
    volumen.connect(salida);
    for (const f of [hz, hz * 1.5]) {
      const o = contexto.createOscillator();
      o.type = 'square'; // más penetrante que un tono puro
      o.frequency.value = f;
      o.connect(volumen);
      o.start(desde);
      o.stop(desde + dura);
      osciladores.push(o);
    }
  }
  return () => osciladores.forEach((o) => o.stop());
}

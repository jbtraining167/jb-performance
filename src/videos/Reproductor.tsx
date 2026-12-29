import { useCallback, useEffect, useRef, useState } from 'react';
import { Reintentar } from '../compartido/Reintentar';
import { SIN_CONEXION, supabase } from '../compartido/supabase';
import { reloj } from '../timers/motor';
import { DEPOSITO } from './datos';

const VELOCIDADES = [1, 0.5, 0.25];
const UN_CUADRO = 1 / 30;
const UNA_HORA = 3600;

/** El estado del video. Lo maneja la pantalla, para que las notas también puedan moverlo. */
export function useReproductor() {
  const ref = useRef<HTMLVideoElement>(null);
  const [segundo, setSegundo] = useState(0);
  const pendiente = useRef<number | null>(null);

  const irA = useCallback((s: number) => {
    const video = ref.current;
    if (!video) return;
    video.pause();
    // Con poca señal se puede tocar una nota antes de que el video cargue: se salta apenas termine.
    pendiente.current = video.duration ? null : s;
    if (video.duration) video.currentTime = Math.min(Math.max(0, s), video.duration);
    setSegundo(video.duration ? video.currentTime : s);
  }, []);
  const alCargar = useCallback(() => {
    if (pendiente.current !== null) irA(pendiente.current);
  }, [irA]);
  return { ref, segundo, setSegundo, irA, alCargar };
}

type Props = { ruta: string; marcas: number[]; r: ReturnType<typeof useReproductor> };

export function Reproductor({ ruta, marcas, r }: Props) {
  const [enlace, setEnlace] = useState('');
  const [fallo, setFallo] = useState(false);
  const [duracion, setDuracion] = useState(0);
  const [andando, setAndando] = useState(false);
  const [velocidad, setVelocidad] = useState(1);
  const { ref, segundo, setSegundo, irA } = r;

  // El archivo es privado: la base entrega un enlace que vence en una hora.
  const pedir = useCallback(async () => {
    setFallo(false);
    const { data } = await supabase.storage.from(DEPOSITO).createSignedUrl(ruta, UNA_HORA);
    if (data) setEnlace(`${data.signedUrl}#t=0.01`); // así el iPhone muestra el primer cuadro
    else setFallo(true);
  }, [ruta]);
  useEffect(() => void pedir(), [pedir]);

  useEffect(() => {
    if (ref.current) ref.current.playbackRate = velocidad;
  }, [ref, velocidad, enlace]);

  if (fallo) return <Reintentar mensaje={navigator.onLine ? 'No se pudo cargar el video.' : SIN_CONEXION} hacer={pedir} />;

  const alternar = () => {
    const video = ref.current!;
    if (video.paused) void video.play().catch(() => {}); // lo interrumpe una pausa inmediata: no es un error
    else video.pause();
  };
  return (
    <div className="reproductor">
      <video
        ref={ref}
        src={enlace || undefined}
        muted
        playsInline
        preload="auto"
        onClick={alternar}
        onLoadedMetadata={(e) => {
          setDuracion(e.currentTarget.duration);
          e.currentTarget.playbackRate = velocidad;
          r.alCargar();
        }}
        onTimeUpdate={(e) => setSegundo(e.currentTarget.currentTime)}
        onPlay={() => setAndando(true)}
        onPause={() => setAndando(false)}
        onError={() => enlace && setFallo(true)}
      />
      <div className="linea">
        {duracion > 0 && marcas.map((m, i) => <i key={i} style={{ left: `${(m / duracion) * 100}%` }} />)}
        <input
          type="range"
          aria-label="Momento del video"
          aria-valuetext={reloj(segundo)}
          min={0}
          max={duracion || 1}
          step={0.01}
          value={segundo}
          onChange={(e) => irA(Number(e.target.value))}
        />
      </div>
      <p className="tiempos"><span>{reloj(segundo)}</span><span>{reloj(duracion)}</span></p>
      <div className="mandos">
        <button aria-label="Un cuadro atrás" onClick={() => irA(segundo - UN_CUADRO)}><Icono d="M15 5l-8 7 8 7zM5 5v14" /></button>
        <button className="reproducir" onClick={alternar}>{andando ? 'Pausar' : 'Ver'}</button>
        <button aria-label="Un cuadro adelante" onClick={() => irA(segundo + UN_CUADRO)}><Icono d="M9 5l8 7-8 7zM19 5v14" /></button>
      </div>
      <div className="velocidades" role="radiogroup" aria-label="Velocidad">
        {VELOCIDADES.map((v) => (
          <button key={v} role="radio" aria-checked={velocidad === v} onClick={() => setVelocidad(v)}>
            {v === 1 ? 'Normal' : `${v.toLocaleString('es-AR')}x`}
          </button>
        ))}
      </div>
    </div>
  );
}

const Icono = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="28" fill="currentColor" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d={d} /></svg>
);

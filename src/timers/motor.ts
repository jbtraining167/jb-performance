// Motor de los timers. No sabe nada de pantallas ni de sonido: a partir de la
// configuración arma una lista de fases, y para cualquier instante dice en cuál está.
// Así el reloj no se atrasa aunque el celular frene la app: siempre se calcula
// contra la hora real, no contando de a un segundo.

export type Modo = 'tabata' | 'emom' | 'amrap' | 'fortime' | 'descanso';
export type Config = Record<string, number>; // tiempos en segundos

export type Fase = {
  tipo: 'preparacion' | 'trabajo' | 'descanso';
  titulo: string;
  dura: number; // milisegundos; Infinity si no tiene tope
  ronda?: number;
  sube?: boolean; // muestra el tiempo hacia arriba
};

export type Senal = { en: number; tipo: 'cuenta' | 'trabajo' | 'descanso' | 'fin' };

export function armarFases(modo: Modo, c: Config): Fase[] {
  const fases: Fase[] = [];
  if (c.preparacion > 0) fases.push({ tipo: 'preparacion', titulo: 'Preparate', dura: c.preparacion * 1000 });

  switch (modo) {
    case 'tabata':
      for (let ronda = 1; ronda <= c.rondas; ronda++) {
        fases.push({ tipo: 'trabajo', titulo: 'Trabajo', dura: c.trabajo * 1000, ronda });
        // Después de la última ronda no hay descanso: se terminó.
        if (ronda < c.rondas) fases.push({ tipo: 'descanso', titulo: 'Descanso', dura: c.descanso * 1000, ronda });
      }
      break;
    case 'emom':
      for (let ronda = 1; ronda <= c.rondas; ronda++) {
        fases.push({ tipo: 'trabajo', titulo: 'Trabajo', dura: c.cada * 1000, ronda });
      }
      break;
    case 'amrap':
      fases.push({ tipo: 'trabajo', titulo: 'Trabajo', dura: c.duracion * 1000 });
      break;
    case 'fortime':
      fases.push({ tipo: 'trabajo', titulo: 'Trabajo', dura: c.tope > 0 ? c.tope * 1000 : Infinity, sube: true });
      break;
    case 'descanso':
      fases.push({ tipo: 'descanso', titulo: 'Descanso', dura: c.duracion * 1000 });
      break;
  }
  return fases;
}

export const duracionTotal = (fases: Fase[]) => fases.reduce((suma, f) => suma + f.dura, 0);

/** En qué fase está el timer cuando pasaron `t` milisegundos. */
export function ubicar(fases: Fase[], t: number) {
  let inicio = 0;
  for (let indice = 0; indice < fases.length; indice++) {
    const fase = fases[indice];
    if (t < inicio + fase.dura) {
      const pasado = Math.max(0, t - inicio);
      return { indice, fase, pasado, restante: fase.dura - pasado, terminado: false };
    }
    inicio += fase.dura;
  }
  const indice = fases.length - 1;
  return { indice, fase: fases[indice], pasado: fases[indice].dura, restante: 0, terminado: true };
}

/** Todos los avisos sonoros: 3-2-1 antes de cada cambio, un tono por fase y el final. */
export function armarSenales(fases: Fase[]): Senal[] {
  const senales: Senal[] = [];
  let inicio = 0;
  fases.forEach((fase, i) => {
    // La primera fase arranca con el toque del botón, no necesita aviso.
    if (i > 0 && fase.tipo !== 'preparacion') senales.push({ en: inicio, tipo: fase.tipo });
    if (fase.dura === Infinity) return;
    const fin = inicio + fase.dura;
    for (const faltan of [3000, 2000, 1000]) {
      if (fase.dura > faltan) senales.push({ en: fin - faltan, tipo: 'cuenta' });
    }
    if (i === fases.length - 1) senales.push({ en: fin, tipo: 'fin' });
    inicio = fin;
  });
  return senales;
}

/** 75 → "1:15" */
export function reloj(segundos: number) {
  const s = Math.max(0, Math.floor(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Lo que muestran los números grandes. Las fases de menos de un minuto van solo en segundos. */
export function numeros(fase: Fase, pasado: number, restante: number) {
  if (fase.sube) return reloj(pasado / 1000);
  const s = Math.ceil(restante / 1000); // hacia arriba: "1" dura hasta que llega el cambio
  return fase.dura < 60_000 ? String(s) : reloj(s);
}

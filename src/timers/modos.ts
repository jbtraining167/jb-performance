import type { Config, Modo } from './motor';

export type Campo = {
  clave: string;
  texto: string;
  tipo: 'tiempo' | 'cantidad';
  min: number;
  max: number;
  paso?: number; // si falta, crece con el valor: de a 5 s, 15 s o 1 min
  cero?: string; // qué mostrar cuando vale 0
};

const PREPARACION: Campo = { clave: 'preparacion', texto: 'Preparación', tipo: 'tiempo', min: 0, max: 60, cero: 'Sin preparación' };
const RONDAS: Campo = { clave: 'rondas', texto: 'Rondas', tipo: 'cantidad', min: 1, max: 60 };
const HORA_Y_MEDIA = 90 * 60;

export const MODOS: Record<Modo, { nombre: string; detalle: string; campos: Campo[]; inicial: Config }> = {
  tabata: {
    nombre: 'Tabata',
    detalle: 'Trabajo y descanso por rondas',
    campos: [
      { clave: 'trabajo', texto: 'Trabajo', tipo: 'tiempo', min: 5, max: 600 },
      { clave: 'descanso', texto: 'Descanso', tipo: 'tiempo', min: 5, max: 600 },
      RONDAS,
      PREPARACION,
    ],
    inicial: { trabajo: 20, descanso: 10, rondas: 8, preparacion: 10 },
  },
  emom: {
    nombre: 'EMOM',
    detalle: 'Un bloque nuevo cada minuto',
    campos: [
      { clave: 'cada', texto: 'Cada', tipo: 'tiempo', min: 10, max: 600 },
      RONDAS,
      PREPARACION,
    ],
    inicial: { cada: 60, rondas: 10, preparacion: 10 },
  },
  amrap: {
    nombre: 'AMRAP',
    detalle: 'Todas las rondas que puedas',
    campos: [{ clave: 'duracion', texto: 'Duración', tipo: 'tiempo', min: 60, max: HORA_Y_MEDIA, paso: 60 }, PREPARACION],
    inicial: { duracion: 12 * 60, preparacion: 10 },
  },
  fortime: {
    nombre: 'For Time',
    detalle: 'Lo más rápido posible',
    campos: [
      { clave: 'tope', texto: 'Tiempo máximo', tipo: 'tiempo', min: 0, max: HORA_Y_MEDIA, paso: 60, cero: 'Sin tope' },
      PREPARACION,
    ],
    inicial: { tope: 0, preparacion: 10 },
  },
  descanso: {
    nombre: 'Descanso',
    detalle: 'Pausa entre series',
    campos: [{ clave: 'duracion', texto: 'Duración', tipo: 'tiempo', min: 5, max: 900 }],
    inicial: { duracion: 90 },
  },
};

export const esModo = (m?: string): m is Modo => m !== undefined && Object.hasOwn(MODOS, m);

// Cada timer recuerda la última configuración usada.
const claveGuardado = (modo: Modo) => `jb.timer.${modo}`;
export const leerConfig = (modo: Modo): Config => ({
  ...MODOS[modo].inicial,
  ...JSON.parse(localStorage.getItem(claveGuardado(modo)) ?? '{}'),
});
export const guardarConfig = (modo: Modo, c: Config) => localStorage.setItem(claveGuardado(modo), JSON.stringify(c));

/** Próximo valor al tocar + o −, siempre dentro de los límites. */
export function mover({ tipo, paso, min, max }: Campo, valor: number, sentido: 1 | -1) {
  const v = sentido === 1 ? valor : valor - 1; // para que bajar deshaga exactamente lo que hizo subir
  const salto = paso ?? (tipo === 'cantidad' ? 1 : v < 60 ? 5 : v < 300 ? 15 : 60);
  return Math.min(max, Math.max(min, valor + sentido * salto));
}

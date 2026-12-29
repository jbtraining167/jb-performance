import { expect, test, vi } from 'vitest';

vi.mock('../compartido/supabase', () => ({ supabase: {}, mensajeDeError: () => '' }));
const { leerCarga, textoSerie } = await import('./datos');

test('la carga se escribe con coma o con punto, y vacía es peso corporal', () => {
  expect(['100', '82,5', ' 82.5 ', '0', '', '7,25'].map(leerCarga)).toEqual([100, 82.5, 82.5, null, null, 7.3]);
  expect(['cien', '100 kg', '-5', '1000', '1,5,2'].map(leerCarga)).toEqual(Array(5).fill(undefined));
});

test('la serie en una línea', () => {
  expect(textoSerie({ carga: 82.5, repeticiones: 5, rpe: 8 })).toBe('82,5 kg × 5 · RPE 8');
  expect(textoSerie({ carga: null, repeticiones: 12, rpe: 7 })).toBe('Peso corporal × 12 · RPE 7');
});

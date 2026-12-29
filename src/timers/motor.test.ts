import { describe, expect, test } from 'vitest';
import { armarFases, armarSenales, duracionTotal, numeros, reloj, ubicar } from './motor';

const TABATA = { preparacion: 10, trabajo: 20, descanso: 10, rondas: 8 };

describe('fases', () => {
  test('el Tabata clásico dura 3:50 más la preparación', () => {
    const f = armarFases('tabata', TABATA);
    expect(f).toHaveLength(1 + 8 + 7);
    expect(duracionTotal(f)).toBe((10 + 230) * 1000);
    expect(f.at(-1)).toMatchObject({ tipo: 'trabajo', ronda: 8 });
  });
  test('EMOM de 10 minutos', () => {
    const f = armarFases('emom', { preparacion: 0, cada: 60, rondas: 10 });
    expect(f.map((x) => x.ronda)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(duracionTotal(f)).toBe(600_000);
  });
  test('For Time sin tope no termina solo', () => {
    const f = armarFases('fortime', { preparacion: 0, tope: 0 });
    expect(ubicar(f, 5 * 3600_000).terminado).toBe(false);
    expect(ubicar(armarFases('fortime', { preparacion: 0, tope: 60 }), 60_000).terminado).toBe(true);
  });
});

describe('ubicar', () => {
  const f = armarFases('tabata', TABATA);
  test.each([
    [0, 'preparacion', undefined, 10_000],
    [9_999, 'preparacion', undefined, 1],
    [10_000, 'trabajo', 1, 20_000],
    [30_000, 'descanso', 1, 10_000],
    [40_000, 'trabajo', 2, 20_000],
    [239_999, 'trabajo', 8, 1],
  ])('a los %i ms', (t, tipo, ronda, restante) => {
    const u = ubicar(f, t);
    expect(u.fase).toMatchObject({ tipo });
    expect(u.fase.ronda).toBe(ronda);
    expect(u.restante).toBe(restante);
  });
  test('después del final', () => expect(ubicar(f, 240_000)).toMatchObject({ terminado: true, restante: 0 }));
});

describe('avisos', () => {
  test('3-2-1 y tono en cada cambio', () => {
    const f = armarFases('tabata', { preparacion: 5, trabajo: 20, descanso: 10, rondas: 2 });
    expect(armarSenales(f).map((s) => [s.en / 1000, s.tipo])).toEqual([
      [2, 'cuenta'], [3, 'cuenta'], [4, 'cuenta'], [5, 'trabajo'],
      [22, 'cuenta'], [23, 'cuenta'], [24, 'cuenta'], [25, 'descanso'],
      [32, 'cuenta'], [33, 'cuenta'], [34, 'cuenta'], [35, 'trabajo'],
      [52, 'cuenta'], [53, 'cuenta'], [54, 'cuenta'], [55, 'fin'],
    ]);
  });
  test('sin tope solo avisa el arranque', () => {
    expect(armarSenales(armarFases('fortime', { preparacion: 5, tope: 0 })).at(-1)).toEqual({ en: 5000, tipo: 'trabajo' });
  });
});

test('números en pantalla', () => {
  expect(reloj(75)).toBe('1:15');
  const [corta] = armarFases('descanso', { duracion: 30 });
  expect(numeros(corta, 0, 30_000)).toBe('30');
  expect(numeros(corta, 29_500, 500)).toBe('1');
  const [larga] = armarFases('amrap', { duracion: 720 });
  expect(numeros(larga, 0, 720_000)).toBe('12:00');
  const [sube] = armarFases('fortime', { tope: 0 });
  expect(numeros(sube, 61_900, Infinity)).toBe('1:01');
});

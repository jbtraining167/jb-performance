import { afterEach, expect, test, vi } from 'vitest';
import { cuadricula, diasEntre, haceCuanto, hoy, lunesDe, mesDe, sumarDias, sumarMeses } from './fechas';

afterEach(() => vi.useRealTimers());

test('el día cambia a la medianoche de Argentina, no a la de Londres', () => {
  vi.useFakeTimers({ now: new Date('2026-12-30T02:59:00Z') });
  expect(hoy()).toBe('2026-12-29');
  expect(haceCuanto('2026-12-28')).toBe('ayer');
  vi.setSystemTime(new Date('2026-12-30T03:00:00Z'));
  expect(hoy()).toBe('2026-12-30');
});

test('cuentas con fechas', () => {
  expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
  expect(sumarMeses('2026-12-01', 1)).toBe('2027-01-01');
  expect(sumarMeses('2027-01-01', -2)).toBe('2026-11-01');
  expect(mesDe('2026-12-29')).toBe('2026-12-01');
  expect(diasEntre('2026-12-29', '2027-01-03')).toBe(5);
  expect(lunesDe('2026-12-29')).toBe('2026-12-28');
  expect(lunesDe('2027-01-03')).toBe('2026-12-28'); // domingo
});

test('el calendario empieza en lunes', () => {
  const dic = cuadricula('2026-12-01'); // el 1 fue martes
  expect(dic.slice(0, 2)).toEqual([null, '2026-12-01']);
  expect(dic.at(-1)).toBe('2026-12-31');
  expect(cuadricula('2028-02-01').filter(Boolean)).toHaveLength(29);
});

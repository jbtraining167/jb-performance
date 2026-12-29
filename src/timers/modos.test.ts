import { expect, test } from 'vitest';
import { MODOS, mover } from './modos';

const trabajo = MODOS.tabata.campos[0];

test('subir y bajar recorren los mismos valores', () => {
  const subida = [5];
  while (subida.at(-1)! < trabajo.max) subida.push(mover(trabajo, subida.at(-1)!, 1));
  const bajada = [trabajo.max];
  while (bajada.at(-1)! > trabajo.min) bajada.push(mover(trabajo, bajada.at(-1)!, -1));
  expect(subida.slice(0, 14)).toEqual([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 75, 90]);
  expect(bajada.reverse()).toEqual(subida);
});

test('no se pasa de los límites', () => {
  expect(mover(trabajo, 5, -1)).toBe(5);
  expect(mover(trabajo, 600, 1)).toBe(600);
  expect(mover(MODOS.fortime.campos[0], 60, -1)).toBe(0);
});

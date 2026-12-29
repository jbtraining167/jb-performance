import { expect, test, vi } from 'vitest';
import type { Atleta } from './datos';

vi.mock('../compartido/supabase', () => ({ supabase: {}, mensajeDeError: () => '' }));
const { armarPlanilla, armarPlanillaVideos } = await import('./descargar');

const atleta = (id: string, nombre: string, activo = true) =>
  ({ id, nombre, email: `${id}@ejemplo.com`, deporte: 'Fútbol; sala', activo }) as Atleta;

test('una fila por sesión, los que no tienen también figuran, y nada se ejecuta como fórmula', () => {
  const planilla = armarPlanilla(
    [atleta('a', 'Ana "Tana"'), atleta('b', '=HYPERLINK("x")', false)],
    [{ atleta_id: 'a', fecha: '2026-12-28', rpe: 7 }, { atleta_id: 'a', fecha: '2026-12-29', rpe: 8 }],
  );
  expect(planilla.split('\r\n')).toEqual([
    'Atleta;Email;Deporte;Estado;Fecha;RPE',
    '"Ana ""Tana""";a@ejemplo.com;"Fútbol; sala";Activo;2026-12-28;7',
    '"Ana ""Tana""";a@ejemplo.com;"Fútbol; sala";Activo;2026-12-29;8',
    `"'=HYPERLINK(""x"")";b@ejemplo.com;"Fútbol; sala";Desactivado;;`,
  ]);
});

test('los videos llevan la corrección escrita, en orden, y la carga con coma', () => {
  const planilla = armarPlanillaVideos([atleta('a', 'Ana')], [{
    atleta_id: 'a', fecha: '2026-12-29', ejercicio: 'Peso muerto', carga: 102.5, repeticiones: 5, rpe: 8,
    notas_video: [{ segundo: 67.4, texto: 'Espalda neutra' }, { segundo: null, texto: 'Bien' }],
  }]);
  expect(planilla.split('\r\n')[1]).toBe('Ana;2026-12-29;Peso muerto;102,5;5;8;"Bien\n1:07 Espalda neutra"');
});

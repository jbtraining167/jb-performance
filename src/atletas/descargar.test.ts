import { expect, test, vi } from 'vitest';
import type { Atleta } from './datos';

vi.mock('../compartido/supabase', () => ({ supabase: {}, mensajeDeError: () => '' }));
const { armarPlanilla } = await import('./descargar');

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

// Carga datos de ejemplo en la base local para ver la app con contenido:
//   node pruebas/sembrar-ejemplo.ts
import { ADMIN, ANA, BRUNO, preparar, sql } from './preparar.ts';

const admin = await preparar();
const crear = async (nombre: string, email: string, deporte: string) => {
  const { data, error } = await admin.c.functions.invoke('atletas', {
    body: { accion: 'crear', nombre, email, deporte, clave: 'clave-ejemplo-1' },
  });
  if (error) throw error;
  return data.id as string;
};
const lucia = await crear('Lucía Ejemplo', 'lucia@ejemplo.com', 'Handball');
const tomas = await crear('Tomás Ejemplo', 'tomas@ejemplo.com', 'Judo');

// Entrenan algunos días de los últimos dos meses. Hoy nadie registró todavía.
const id = (email: string) => sql(`select id from public.perfiles where email = '${email}'`);
const entrenar = (atleta: string, desde: number, dias: string) =>
  sql(`insert into public.sesiones (atleta_id, fecha, rpe)
       select '${atleta}', f, 3 + (extract(day from f)::int * 7) % 8
       from (select privado.hoy() - n f from generate_series(${desde}, 60) n) x
       where extract(isodow from f) in (${dias})`);
entrenar(id(ANA.email), 1, '1, 2, 4, 5, 6');
entrenar(id(BRUNO.email), 1, '1, 3, 5');
entrenar(lucia, 8, '2, 4');
entrenar(tomas, 20, '1, 3');
await admin.c.functions.invoke('atletas', { body: { accion: 'estado', id: tomas, activo: false } });
console.log(`Listo. Administrador: ${ADMIN.email} / ${ADMIN.clave} · Atletas: ${ANA.email} / ${ANA.clave}, ${BRUNO.email} / ${BRUNO.clave}`);

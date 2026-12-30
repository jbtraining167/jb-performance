import { hoy } from '../compartido/fechas';
import { mensajeDeError, supabase } from '../compartido/supabase';
import { reloj } from '../timers/motor';
import type { DatosPrivados, DatosPublicos } from '../perfil/datos';
import type { Nota } from '../videos/datos';
import type { Atleta } from './datos';

const PAGINA = 1000; // lo máximo que devuelve Supabase por pedido

type Sesion = { atleta_id: string; fecha: string; rpe: number };
type VideoConNotas = {
  atleta_id: string; fecha: string; ejercicio: string; carga: number | null; repeticiones: number; rpe: number;
  notas_video: Pick<Nota, 'segundo' | 'texto'>[];
};
type Presentacion = DatosPublicos & { perfil_id: string };
type Privado = DatosPrivados & { perfil_id: string };
type Celda = string | number | null;

/** Separada con ";" para que Excel en español la abra bien. */
function armar(filas: Celda[][]) {
  const celda = (v: Celda) => {
    let t = typeof v === 'number' ? String(v).replace('.', ',') : (v ?? '');
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`; // que Excel no lo tome como fórmula
    return /[";\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
  };
  return filas.map((f) => f.map(celda).join(';')).join('\r\n');
}

/** Una fila por sesión. */
export function armarPlanilla(atletas: Atleta[], sesiones: Sesion[]) {
  const filas = atletas.flatMap((a): Celda[][] => {
    const datos = [a.nombre, a.email, a.deporte, a.activo ? 'Activo' : 'Desactivado'];
    const propias = sesiones.filter((s) => s.atleta_id === a.id);
    return propias.length ? propias.map((s) => [...datos, s.fecha, s.rpe]) : [[...datos, null, null]];
  });
  return armar([['Atleta', 'Email', 'Deporte', 'Estado', 'Fecha', 'RPE'], ...filas]);
}

/** Una fila por video, con la corrección escrita. */
export function armarPlanillaVideos(atletas: Atleta[], videos: VideoConNotas[]) {
  const nombres = new Map(atletas.map((a) => [a.id, a.nombre]));
  const correccion = (notas: VideoConNotas['notas_video']) =>
    notas
      .toSorted((a, b) => (a.segundo ?? -1) - (b.segundo ?? -1))
      .map((n) => (n.segundo === null ? n.texto : `${reloj(n.segundo)} ${n.texto}`))
      .join('\n');
  return armar([
    ['Atleta', 'Fecha', 'Ejercicio', 'Carga (kg)', 'Repeticiones', 'RPE', 'Corrección'],
    ...videos.map((v) => [nombres.get(v.atleta_id) ?? '', v.fecha, v.ejercicio, v.carga, v.repeticiones, v.rpe, correccion(v.notas_video)]),
  ]);
}

/** Una fila por atleta, con lo que completó en su perfil. */
export function armarPlanillaPerfiles(atletas: Atleta[], presentaciones: Presentacion[], privados: Privado[]) {
  return armar([
    ['Atleta', 'Nacimiento', 'Peso (kg)', 'Altura (cm)', 'Objetivo', 'Lesiones', 'Club', 'Puesto', 'Descripción', 'Instagram', 'WhatsApp'],
    ...atletas.map((a): Celda[] => {
      const p = presentaciones.find((x) => x.perfil_id === a.id);
      const d = privados.find((x) => x.perfil_id === a.id);
      return [
        a.nombre, d?.nacimiento, d?.peso, d?.altura, d?.objetivo, d?.lesiones, p?.club, p?.puesto, p?.descripcion, p?.instagram, p?.whatsapp,
      ].map((x) => x ?? null);
    }),
  ]);
}

async function traerTodo<T>(tabla: string, columnas: string, orden = ['fecha', 'id']) {
  const filas: T[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    let pedido = supabase.from(tabla).select(columnas);
    for (const columna of orden) pedido = pedido.order(columna);
    const { data, error } = await pedido.range(desde, desde + PAGINA - 1);
    if (error) throw error;
    filas.push(...(data as T[]));
    if (data.length < PAGINA) return filas;
  }
}

/** Copia de seguridad: el plan gratuito de Supabase no hace copias solo. Devuelve un error o nada. */
export async function descargarDatos(atletas: Atleta[]): Promise<string | undefined> {
  let planillas: [nombre: string, texto: string][];
  try {
    const [sesiones, videos, presentaciones, privados] = await Promise.all([
      traerTodo<Sesion>('sesiones', 'atleta_id, fecha, rpe'),
      traerTodo<VideoConNotas>('videos', 'atleta_id, fecha, ejercicio, carga, repeticiones, rpe, notas_video(segundo, texto)'),
      traerTodo<Presentacion>('presentaciones', '*', ['perfil_id']),
      traerTodo<Privado>('datos_privados', '*', ['perfil_id']),
    ]);
    planillas = [['sesiones', armarPlanilla(atletas, sesiones)]];
    if (presentaciones.length + privados.length) planillas.push(['perfiles', armarPlanillaPerfiles(atletas, presentaciones, privados)]);
    if (videos.length) planillas.push(['videos', armarPlanillaVideos(atletas, videos)]);
  } catch (e) {
    return mensajeDeError(e as { code?: string });
  }

  // La marca inicial (BOM) le avisa a Excel que hay acentos.
  const archivos = planillas.map(([nombre, texto]) => new File(['\uFEFF', texto], `jb-training-${nombre}-${hoy()}.csv`, { type: 'text/csv' }));
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: archivos })) {
    // En el celular se abre el menú para mandarlo por WhatsApp, mail o guardarlo.
    try {
      await navigator.share({ files: archivos });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return; // canceló: no es un error
    }
  }
  for (const archivo of archivos) {
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(archivo);
    enlace.download = archivo.name;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 10_000);
  }
}

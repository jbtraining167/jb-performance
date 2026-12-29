import { hoy } from '../compartido/fechas';
import { mensajeDeError, supabase } from '../compartido/supabase';
import { reloj } from '../timers/motor';
import type { Nota } from '../videos/datos';
import type { Atleta } from './datos';

const PAGINA = 1000; // lo máximo que devuelve Supabase por pedido

type Sesion = { atleta_id: string; fecha: string; rpe: number };
type VideoConNotas = {
  atleta_id: string; fecha: string; ejercicio: string; carga: number | null; repeticiones: number; rpe: number;
  notas_video: Pick<Nota, 'segundo' | 'texto'>[];
};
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

async function traerTodo<T>(tabla: string, columnas: string) {
  const filas: T[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await supabase
      .from(tabla).select(columnas).order('fecha').order('id').range(desde, desde + PAGINA - 1);
    if (error) throw error;
    filas.push(...(data as T[]));
    if (data.length < PAGINA) return filas;
  }
}

/** Copia de seguridad: el plan gratuito de Supabase no hace copias solo. Devuelve un error o nada. */
export async function descargarDatos(atletas: Atleta[]): Promise<string | undefined> {
  let planillas: [nombre: string, texto: string][];
  try {
    const [sesiones, videos] = await Promise.all([
      traerTodo<Sesion>('sesiones', 'atleta_id, fecha, rpe'),
      traerTodo<VideoConNotas>('videos', 'atleta_id, fecha, ejercicio, carga, repeticiones, rpe, notas_video(segundo, texto)'),
    ]);
    planillas = [['sesiones', armarPlanilla(atletas, sesiones)]];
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

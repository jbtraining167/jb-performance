import { mensajeDeError, supabase } from '../compartido/supabase';
import type { Resultado } from '../compartido/useCarga';

export type Video = {
  id: string;
  atleta_id: string;
  atleta: string;
  fecha: string;
  ejercicio: string;
  carga: number | null; // en kilos; vacía es peso corporal
  repeticiones: number;
  rpe: number;
  corregido_en: string | null;
  se_borra: string | null;
  disponible: boolean; // el archivo se borra a los 30 días de corregido
};
export type Nota = { id: string; segundo: number | null; texto: string };

export const DEPOSITO = 'videos';
export const rutaDe = (v: Pick<Video, 'id' | 'atleta_id'>) => `${v.atleta_id}/${v.id}.mp4`;

export const textoCarga = (carga: number | null) => (carga ? `${carga.toLocaleString('es-AR')} kg` : 'Peso corporal');
export const textoSerie = (v: Pick<Video, 'carga' | 'repeticiones' | 'rpe'>) =>
  `${textoCarga(v.carga)} × ${v.repeticiones} · RPE ${v.rpe}`;

/** "102,5" → 102.5. Vacío o cero es peso corporal; undefined si no es un número válido. */
export function leerCarga(texto: string): number | null | undefined {
  const t = texto.trim().replace(',', '.');
  if (t === '') return null;
  const n = /^\d+(\.\d+)?$/.test(t) ? Math.round(Number(t) * 10) / 10 : NaN;
  if (n === 0) return null;
  return n < 1000 ? n : undefined;
}

export async function traerVideos(limite: number, atleta: string | null): Promise<Resultado<Video[]>> {
  let pedido = supabase.from('lista_videos').select('*');
  if (atleta) pedido = pedido.eq('atleta_id', atleta);
  const { data, error } = await pedido.order('creado_en', { ascending: false }).limit(limite);
  return error ? { error: mensajeDeError(error) } : { datos: data };
}

export async function traerVideo(id: string): Promise<Resultado<{ video: Video; notas: Nota[] }>> {
  const [video, notas] = await Promise.all([
    supabase.from('lista_videos').select('*').eq('id', id).maybeSingle(),
    // Primero los comentarios generales y después los momentos, en orden.
    supabase.from('notas_video').select('id, segundo, texto').eq('video_id', id)
      .order('segundo', { nullsFirst: true }).order('creado_en'),
  ]);
  const error = video.error ?? notas.error;
  if (error) return { error: mensajeDeError(error) };
  return video.data ? { datos: { video: video.data, notas: notas.data! } } : { error: 'No encontré ese video.' };
}

type Respuesta = PromiseLike<{ error: { code?: string } | null }>;
const fallo = async (pedido: Respuesta) => {
  const { error } = await pedido;
  return error ? mensajeDeError(error) : undefined;
};

export const agregarNota = (video_id: string, segundo: number | null, texto: string) =>
  fallo(supabase.from('notas_video').insert({ video_id, segundo, texto: texto.trim() }));
export const borrarNota = (id: string) => fallo(supabase.from('notas_video').delete().eq('id', id));
/** 'now' lo resuelve la base con su propia hora. */
export const enviarCorreccion = (id: string) =>
  fallo(supabase.from('videos').update({ corregido_en: 'now' }).eq('id', id));

export async function borrarVideo(v: Video) {
  const { error } = await supabase.storage.from(DEPOSITO).remove([rutaDe(v)]);
  return error ? mensajeDeError({}) : fallo(supabase.from('videos').delete().eq('id', v.id));
}

/** Borra los archivos corregidos hace 30 días. Si falla, se vuelve a intentar la próxima vez que se abra la app. */
export async function limpiarVencidos() {
  const { data } = await supabase.from('videos_vencidos').select('archivo').limit(500);
  if (data?.length) await supabase.storage.from(DEPOSITO).remove(data.map((v) => v.archivo));
}

// Qué correcciones ya abrió el atleta. Se recuerda en el celular: es solo para avisarle de las nuevas.
const VISTOS = 'jb.vistos';
const vistos = (): string[] => JSON.parse(localStorage.getItem(VISTOS) ?? '[]');
export const yaVisto = (id: string) => vistos().includes(id);
export const marcarVisto = (id: string) => {
  if (!yaVisto(id)) localStorage.setItem(VISTOS, JSON.stringify([...vistos(), id]));
};

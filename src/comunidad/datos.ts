import { mensajeDeError, supabase } from '../compartido/supabase';
import type { Resultado } from '../compartido/useCarga';
import { borrarFoto, prepararFotos, rutaFoto } from './fotos';

type Autor = { autor_id: string; autor: string; autor_rol: 'admin' | 'atleta'; autor_foto: string | null };
export type Publicacion = Autor & {
  id: string;
  texto: string;
  con_foto: boolean;
  fijada: boolean;
  creado_en: string;
  comentarios: number;
  ultima_novedad: string; // cuándo se publicó o se comentó por última vez
};
export type Comentario = Autor & { id: string; texto: string; creado_en: string };

const fotoDe = (a: Autor) => a.autor_foto && rutaFoto(a.autor_id, a.autor_foto);
const fotosDe = (p: Publicacion) => [fotoDe(p), p.con_foto && rutaFoto(p.autor_id, p.id)];

export async function traerPublicaciones(limite: number): Promise<Resultado<Publicacion[]>> {
  const { data, error } = await supabase.from('lista_publicaciones').select('*')
    .order('fijada', { ascending: false }).order('creado_en', { ascending: false }).limit(limite);
  if (error) return { error: mensajeDeError(error) };
  await prepararFotos(data.flatMap(fotosDe));
  return { datos: data };
}

export async function traerPublicacion(id: string): Promise<Resultado<{ publicacion: Publicacion; comentarios: Comentario[] }>> {
  const [publicacion, comentarios] = await Promise.all([
    supabase.from('lista_publicaciones').select('*').eq('id', id).maybeSingle(),
    supabase.from('lista_comentarios').select('*').eq('publicacion_id', id).order('creado_en').limit(1000),
  ]);
  const error = publicacion.error ?? comentarios.error;
  if (error) return { error: mensajeDeError(error) };
  if (!publicacion.data) return { error: 'Esa publicación ya no está.' };
  await prepararFotos([...fotosDe(publicacion.data), ...comentarios.data!.map(fotoDe)]);
  return { datos: { publicacion: publicacion.data, comentarios: comentarios.data! } };
}

type Respuesta = PromiseLike<{ error: { code?: string } | null }>;
const fallo = async (pedido: Respuesta) => {
  const { error } = await pedido;
  return error ? mensajeDeError(error) : undefined;
};

/** Se puede reintentar sin publicar dos veces. La foto tiene que estar subida. */
export async function publicar(p: { id: string; texto: string; con_foto: boolean }): Promise<string | undefined> {
  const { error } = await supabase.from('publicaciones').insert(p);
  // 23505: ya había quedado publicada en un intento anterior.
  if (error && error.code !== '23505') return mensajeDeError(error);
}
export const fijar = (id: string, fijada: boolean) => fallo(supabase.from('publicaciones').update({ fijada }).eq('id', id));
export const comentar = (publicacion_id: string, texto: string) =>
  fallo(supabase.from('comentarios').insert({ publicacion_id, texto: texto.trim() }));
export const borrarComentario = (id: string) => fallo(supabase.from('comentarios').delete().eq('id', id));

export async function borrarPublicacion(p: Publicacion) {
  const error = await fallo(supabase.from('publicaciones').delete().eq('id', p.id));
  if (!error && p.con_foto) await borrarFoto(p.autor_id, p.id);
  return error;
}

// Hasta dónde leyó cada uno. Se recuerda en el celular: es solo para avisar de lo nuevo.
const clave = (yo: string) => `jb.leido.${yo}`;
export const leidoHasta = (yo: string) => localStorage.getItem(clave(yo)) ?? '';
export const esNueva = (p: Publicacion, yo: string, leido: string) => p.autor_id !== yo && p.creado_en > leido;
export function marcarLeido(yo: string, publicaciones: Publicacion[]) {
  const ultima = publicaciones.reduce((max, p) => (p.ultima_novedad > max ? p.ultima_novedad : max), leidoHasta(yo));
  if (ultima) localStorage.setItem(clave(yo), ultima);
}

/** Lo que publicaron otros y lo que le comentaron a uno desde la última visita. */
export async function contarSinLeer(yo: string) {
  const desde = leidoHasta(yo) || '1970-01-01';
  const cuenta = { count: 'exact', head: true } as const;
  const [publicaciones, comentarios] = await Promise.all([
    supabase.from('publicaciones').select('id', cuenta).neq('autor_id', yo).gt('creado_en', desde),
    supabase.from('comentarios').select('id, publicaciones!inner(autor_id)', cuenta)
      .eq('publicaciones.autor_id', yo).neq('autor_id', yo).gt('creado_en', desde),
  ]);
  return (publicaciones.count ?? 0) + (comentarios.count ?? 0);
}

import { prepararFotos, rutaFoto } from '../comunidad/fotos';
import { hoy } from '../compartido/fechas';
import { mensajeDeError, supabase } from '../compartido/supabase';
import type { Resultado } from '../compartido/useCarga';
import { leerCarga } from '../videos/datos';

/** Lo que ven todos los que tienen cuenta. */
export type DatosPublicos = {
  club: string | null;
  puesto: string | null;
  descripcion: string | null;
  instagram: string | null; // sin la arroba
  whatsapp: string | null; // solo números, con el código de país
};
/** Lo que ven solo el atleta y el administrador. */
export type DatosPrivados = {
  nacimiento: string | null;
  peso: number | null; // kilos
  altura: number | null; // centímetros
  objetivo: string | null;
  lesiones: string | null;
};
export type Integrante = DatosPublicos & {
  id: string; nombre: string; rol: 'admin' | 'atleta'; activo: boolean; deporte: string | null; foto: string | null;
};

const fotoDe = (i: Integrante) => i.foto && rutaFoto(i.id, i.foto);

export async function traerIntegrantes(): Promise<Resultado<Integrante[]>> {
  const { data, error } = await supabase.from('comunidad').select('*').eq('activo', true).order('rol').order('nombre');
  if (error) return { error: mensajeDeError(error) };
  await prepararFotos(data.map(fotoDe));
  return { datos: data };
}

export async function traerIntegrante(id: string): Promise<Resultado<Integrante>> {
  const { data, error } = await supabase.from('comunidad').select('*').eq('id', id).maybeSingle();
  if (error) return { error: mensajeDeError(error) };
  if (!data) return { error: 'No encontré a esa persona.' };
  await prepararFotos([fotoDe(data)]);
  return { datos: data };
}

/** El perfil entero. La base solo entrega los datos privados a su dueño y al administrador. */
export async function traerPerfil(id: string): Promise<Resultado<{ publico: Integrante; privado: DatosPrivados | null }>> {
  const [publico, privado] = await Promise.all([
    traerIntegrante(id),
    supabase.from('datos_privados').select('nacimiento, peso, altura, objetivo, lesiones').eq('perfil_id', id).maybeSingle(),
  ]);
  if (publico.error !== undefined) return publico;
  if (privado.error) return { error: mensajeDeError(privado.error) };
  return { datos: { publico: publico.datos, privado: privado.data } };
}

/** Cada uno guarda solo lo suyo: de quién es la fila lo decide la base. */
async function guardar(tabla: string, datos: object): Promise<string | undefined> {
  const { error } = await supabase.from(tabla).upsert(datos, { onConflict: 'perfil_id' });
  return error ? mensajeDeError(error) : undefined;
}
export const guardarPublicos = (datos: DatosPublicos) => guardar('presentaciones', datos);
export const guardarFoto = (foto: string | null) => guardar('presentaciones', { foto });
export const guardarPrivados = (datos: DatosPrivados) => guardar('datos_privados', datos);

// Lo que escribe la persona → lo que se guarda. Vacío es null; undefined si no se entiende.

/** "@juan.perez" o el enlace del perfil → "juan.perez" */
export function leerInstagram(texto: string): string | null | undefined {
  const usuario = texto.trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?].*$/, '');
  if (!usuario) return texto.trim() ? undefined : null;
  return /^[A-Za-z0-9._]{1,30}$/.test(usuario) ? usuario : undefined;
}

/** Un celular argentino como lo escriba ("011 15 2345-6789") o uno de afuera con "+" → "5491123456789" */
export function leerWhatsapp(texto: string): string | null | undefined {
  const t = texto.trim();
  if (!t) return null;
  if (/[^\d\s()+.-]/.test(t)) return undefined;
  let n = t.replace(/\D/g, '').replace(/^00/, '');
  const conPais = t.startsWith('+') || t.startsWith('00') || /^54\d{10,}$/.test(n);
  if (conPais && !n.startsWith('54')) return /^\d{8,15}$/.test(n) ? n : undefined;
  if (conPais) n = n.replace(/^549?/, '');
  n = n.replace(/^0/, '');
  if (n.length === 12) n = n.replace(/^(\d{2,4})15(\d{6,8})$/, '$1$2'); // el 15 de los celulares
  return n.length === 10 ? `549${n}` : undefined;
}

export function leerPeso(texto: string): number | null | undefined {
  const n = leerCarga(texto);
  return n && (n < 20 || n > 300) ? undefined : n;
}

/** "178" o "1,78" → 178 */
export function leerAltura(texto: string): number | null | undefined {
  const t = texto.trim().replace(',', '.');
  if (!t) return null;
  const n = /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
  const cm = Math.round(n < 3 ? n * 100 : n);
  return cm >= 100 && cm <= 250 ? cm : undefined;
}

export function edad(nacimiento: string, dia = hoy()) {
  const anios = Number(dia.slice(0, 4)) - Number(nacimiento.slice(0, 4));
  return dia.slice(5) < nacimiento.slice(5) ? anios - 1 : anios;
}

/** No escribió nada de sí todavía. */
export const sinCompletar = ({ publico: p, privado }: { publico: Integrante; privado: DatosPrivados | null }) =>
  ![p.club, p.puesto, p.descripcion, p.instagram, p.whatsapp, ...Object.values(privado ?? {})].some(Boolean);

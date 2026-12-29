import type { Resultado } from '../compartido/useCarga';
import { mensajeDeError, SIN_CONEXION, supabase } from '../compartido/supabase';

export type Atleta = {
  id: string;
  nombre: string;
  email: string;
  deporte: string | null;
  activo: boolean;
  sesiones_semana: number;
  sesiones_mes: number;
  ultima_fecha: string | null;
  ultimo_rpe: number | null;
  dias_sin_registrar: number;
};

export const DIAS_ALERTA = 5;
export const conAlerta = (a: Atleta) => a.activo && a.dias_sin_registrar >= DIAS_ALERTA;

export async function traerAtletas(): Promise<Resultado<Atleta[]>> {
  const { data, error } = await supabase.from('resumen_atletas').select('*').order('nombre');
  return error ? { error: mensajeDeError(error) } : { datos: data };
}

export async function traerAtleta(id: string): Promise<Resultado<Atleta>> {
  const { data, error } = await supabase.from('resumen_atletas').select('*').eq('id', id).maybeSingle();
  if (error) return { error: mensajeDeError(error) };
  return data ? { datos: data } : { error: 'No encontré a ese atleta.' };
}

export type DatosAtleta = { nombre: string; email: string; deporte: string; clave: string };
type Pedido =
  | ({ accion: 'crear' } & DatosAtleta)
  | ({ accion: 'editar'; id: string } & DatosAtleta)
  | { accion: 'estado'; id: string; activo: boolean };

/** Cambios sobre cuentas: los hace la función del servidor, que verifica que seas administrador. */
export async function administrar(pedido: Pedido): Promise<Resultado<{ id: string }>> {
  const { data, error } = await supabase.functions.invoke('atletas', { body: pedido });
  if (!error) return { datos: data };
  const cuerpo = await error.context?.json?.().catch(() => null);
  return { error: cuerpo?.error ?? SIN_CONEXION };
}

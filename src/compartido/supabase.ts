import { createClient } from '@supabase/supabase-js';

export const url = import.meta.env.VITE_SUPABASE_URL as string;
export const clave = import.meta.env.VITE_SUPABASE_CLAVE_PUBLICA as string;

export const configurado = Boolean(url && clave);
export const supabase = createClient(url || 'http://sin-configurar.invalid', clave || 'sin-configurar');

export const SIN_CONEXION = 'No hay conexión. Fijate la señal y probá de nuevo.';

export function mensajeDeError({ code }: { code?: string }) {
  if (!code) return SIN_CONEXION; // los errores de red llegan sin código
  // 42501: la base no reconoció la sesión, casi siempre porque venció sin señal.
  if (code === '42501') return 'No pudimos confirmar tu sesión. Fijate la señal y probá de nuevo.';
  return 'Algo falló. Probá de nuevo en un rato.';
}

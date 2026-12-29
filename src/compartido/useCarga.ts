import { useCallback, useEffect, useRef, useState } from 'react';
import { SIN_CONEXION } from './supabase';
import { useAlVolver } from './useAlVolver';

export type Resultado<T> = { datos: T; error?: undefined } | { datos?: undefined; error: string };

/** Trae datos al abrir la pantalla, al volver a la app y cuando vuelve la señal. */
export function useCarga<T>(traer: () => Promise<Resultado<T>>) {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState('');
  const ultimo = useRef(0);

  const recargar = useCallback(async () => {
    const turno = ++ultimo.current;
    // Sin señal se avisa en el acto, en vez de esperar a que se agoten los reintentos.
    const r: Resultado<T> = navigator.onLine ? await traer() : { error: SIN_CONEXION };
    if (turno !== ultimo.current) return; // ya hay un pedido más nuevo
    setError(r.error ?? '');
    if (r.datos) setDatos(r.datos);
  }, [traer]);

  useEffect(() => void recargar(), [recargar]);
  useAlVolver(recargar);
  return { datos, error, recargar };
}

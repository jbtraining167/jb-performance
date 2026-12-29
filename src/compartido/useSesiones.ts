import { useCallback, useState } from 'react';
import { hoy, mesDe, sumarMeses } from './fechas';
import { mensajeDeError, supabase } from './supabase';
import { useCarga } from './useCarga';

/** Sesiones de un atleta (fecha → RPE) y el mes visible del calendario. */
export function useSesiones(atletaId: string) {
  const [mes, setMes] = useState(() => mesDe(hoy()));
  const [desde, setDesde] = useState(() => sumarMeses(mesDe(hoy()), -2));

  const traer = useCallback(async () => {
    const { data, error } = await supabase
      .from('sesiones').select('fecha, rpe').eq('atleta_id', atletaId).gte('fecha', desde)
      .order('fecha', { ascending: false });
    if (error) return { error: mensajeDeError(error) };
    return { datos: new Map(data.map((s) => [s.fecha as string, s.rpe as number])) };
  }, [atletaId, desde]);
  const { datos: sesiones, error, recargar } = useCarga(traer);

  const irAMes = (nuevo: string) => {
    setMes(nuevo);
    if (nuevo < desde) setDesde(sumarMeses(nuevo, -5)); // trae los meses que falten
  };
  return { sesiones, error, recargar, mes, irAMes };
}

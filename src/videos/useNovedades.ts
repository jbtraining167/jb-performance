import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { limpiarFotos } from '../comunidad/fotos';
import type { Perfil } from '../compartido/Sesion';
import { supabase } from '../compartido/supabase';
import { useAlVolver } from '../compartido/useAlVolver';
import { limpiarVencidos, yaVisto } from './datos';

/** El número del menú: videos por corregir para el administrador, correcciones sin abrir para el atleta. */
export function useNovedades(rol: Perfil['rol']) {
  const { pathname } = useLocation();
  const [cantidad, setCantidad] = useState(0);

  async function contar() {
    if (!navigator.onLine) return;
    const videos = supabase.from('videos');
    if (rol === 'admin') {
      const { count } = await videos.select('id', { count: 'exact', head: true }).is('corregido_en', null);
      if (count !== null) setCantidad(count);
    } else {
      const { data } = await videos.select('id').not('corregido_en', 'is', null).order('corregido_en', { ascending: false }).limit(50);
      if (data) setCantidad(data.filter((v) => !yaVisto(v.id)).length);
    }
  }

  // Se vuelve a contar al cambiar de pantalla y al volver a la app.
  useEffect(() => void contar(), [pathname, rol]);
  useAlVolver(contar);
  useEffect(() => {
    if (rol !== 'admin') return;
    void limpiarVencidos();
    void limpiarFotos();
  }, [rol]);
  return cantidad;
}

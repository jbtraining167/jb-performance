import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { useAlVolver } from '../compartido/useAlVolver';
import { contarSinLeer } from './datos';

/** El número del menú. Adentro de la comunidad no hace falta. */
export function useSinLeer(yo: string) {
  const { pathname } = useLocation();
  const adentro = pathname.startsWith('/comunidad');
  const [cantidad, setCantidad] = useState(0);
  async function contar() {
    if (navigator.onLine && !adentro) setCantidad(await contarSinLeer(yo));
  }
  useEffect(() => void contar(), [pathname, yo]);
  useAlVolver(contar);
  return adentro ? 0 : cantidad;
}

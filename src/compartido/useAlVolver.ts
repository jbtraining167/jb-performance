import { useEffect, useEffectEvent } from 'react';

/** Corre algo al volver a la app (puede quedar abierta varios días) y al recuperar la señal. */
export function useAlVolver(hacer: () => void) {
  const alCambiar = useEffectEvent(() => {
    if (document.visibilityState === 'visible') hacer();
  });
  useEffect(() => {
    const escuchar = () => alCambiar();
    document.addEventListener('visibilitychange', escuchar);
    window.addEventListener('online', escuchar);
    return () => {
      document.removeEventListener('visibilitychange', escuchar);
      window.removeEventListener('online', escuchar);
    };
  }, []);
}

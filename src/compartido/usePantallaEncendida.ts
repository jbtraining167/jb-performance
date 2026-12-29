import { useEffect, useState } from 'react';

/** Evita que el celular apague la pantalla. Devuelve false si el celular no lo permite. */
export function usePantallaEncendida() {
  const [permitido, setPermitido] = useState(true);

  useEffect(() => {
    let bloqueo: WakeLockSentinel | undefined;
    let vigente = true;

    async function pedir() {
      if (document.visibilityState !== 'visible') return;
      try {
        const nuevo = await navigator.wakeLock.request('screen');
        if (vigente) {
          bloqueo = nuevo;
          setPermitido(true);
        } else void nuevo.release();
      } catch {
        if (vigente && document.visibilityState === 'visible') setPermitido(false);
      }
    }

    void pedir();
    // El sistema suelta el bloqueo cada vez que se sale de la app: al volver se pide otra vez.
    document.addEventListener('visibilitychange', pedir);
    return () => {
      vigente = false;
      document.removeEventListener('visibilitychange', pedir);
      void bloqueo?.release();
    };
  }, []);

  return permitido;
}

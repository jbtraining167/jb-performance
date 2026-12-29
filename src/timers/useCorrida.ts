import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { armarSenales, ubicar, type Fase } from './motor';
import { programar, retomarSonido } from './sonido';

const ANTICIPO = 1200; // milisegundos de avisos programados por adelantado

/** Hace correr una lista de fases: tiempo, pausa y avisos sonoros. */
export function useCorrida(fases: Fase[]) {
  const senales = useMemo(() => armarSenales(fases), [fases]);
  const [t, setT] = useState(0);
  const [estado, setEstado] = useState<'corriendo' | 'pausado' | 'terminado'>('corriendo');
  const origen = useRef(0); // hora en la que t valía 0
  const programadas = useRef(new Map<number, () => void>());

  const callar = useCallback(() => {
    programadas.current.forEach((cancelar) => cancelar());
    programadas.current.clear();
  }, []);

  useEffect(() => {
    if (estado !== 'corriendo') return;
    origen.current = Date.now() - t;

    const avanzar = () => {
      const ahora = Date.now() - origen.current;
      senales.forEach((s, i) => {
        // El margen hacia atrás evita que se pierda un aviso si la app se trabó un instante.
        if (!programadas.current.has(i) && s.en > ahora - 250 && s.en <= ahora + ANTICIPO) {
          programadas.current.set(i, programar(s.tipo, (s.en - ahora) / 1000));
        }
      });
      setT(ahora);
      if (ubicar(fases, ahora).terminado) setEstado('terminado');
    };

    avanzar();
    const intervalo = setInterval(avanzar, 50);
    const alVolver = () => {
      if (document.visibilityState === 'visible') retomarSonido();
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener('visibilitychange', alVolver);
    };
    // `t` se lee solo al arrancar o al seguir después de una pausa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado, fases, senales]);

  // Al salir de la pantalla no puede quedar nada sonando.
  useEffect(() => callar, [callar]);

  return {
    t,
    estado,
    ...ubicar(fases, t),
    pausar() {
      callar();
      setT(Date.now() - origen.current);
      setEstado('pausado');
    },
    seguir: () => setEstado('corriendo'),
    reiniciar() {
      callar();
      setT(0);
      setEstado('corriendo');
    },
    /** Para For Time: el atleta avisa que terminó. */
    terminar() {
      callar();
      setT(Date.now() - origen.current);
      programar('fin');
      setEstado('terminado');
    },
  };
}

import { useEffect, useState } from 'react';

type EventoInstalar = Event & { prompt: () => Promise<unknown> };

// Android avisa una sola vez, al abrir la página: se guarda por si esta pantalla se dibuja después.
let pendiente: EventoInstalar | null = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  pendiente = e as EventoInstalar;
});

const yaInstalada = () => matchMedia('(display-mode: standalone)').matches;
const esIphone = /iPhone|iPad/.test(navigator.userAgent);

export function Instalar() {
  const [listo, setListo] = useState(pendiente !== null);
  useEffect(() => {
    const alAvisar = () => setListo(true);
    window.addEventListener('beforeinstallprompt', alAvisar);
    return () => window.removeEventListener('beforeinstallprompt', alAvisar);
  }, []);

  if (yaInstalada()) return null;
  if (listo) {
    return (
      <button
        className="secundario"
        onClick={async () => {
          await pendiente?.prompt();
          pendiente = null;
          setListo(false);
        }}
      >
        Instalar en el celular
      </button>
    );
  }
  if (!esIphone) return null;
  return (
    <p className="recuadro">
      <strong>Instalala antes de entrar.</strong> En Safari tocá Compartir, después «Agregar a inicio», y abrila desde el ícono.
    </p>
  );
}

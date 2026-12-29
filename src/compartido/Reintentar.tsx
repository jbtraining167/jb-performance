import { supabase } from './supabase';

type Props = { mensaje: string; hacer: () => void };

export function Reintentar({ mensaje, hacer }: Props) {
  async function reintentar() {
    // Si la sesión venció sin señal, la librería espera un minuto antes de volver a renovarla.
    // Recargar la página la renueva en el momento.
    const { data } = await supabase.auth.getSession();
    if (navigator.onLine && !data.session) location.reload();
    else hacer();
  }
  return (
    <div className="recuadro" role="alert">
      <p>{mensaje}</p>
      <button className="secundario" onClick={reintentar}>Reintentar</button>
    </div>
  );
}

/** Aparece recién al segundo: si la conexión anda bien, nunca se llega a ver. */
export const Cargando = () => <p className="nota cargando" role="status">Cargando</p>;

import { useState } from 'react';
import { EscalaRpe } from '../compartido/EscalaRpe';
import { fechaLarga, hoy } from '../compartido/fechas';
import { Hoja } from '../compartido/Hoja';
import { EXPLICACION_RPE, RPE } from '../compartido/rpe';
import { mensajeDeError, supabase } from '../compartido/supabase';

type Props = { fecha: string; rpeActual?: number; alCerrar: () => void; alGuardar: () => Promise<void> };

export function RegistrarSesion({ fecha, rpeActual, alCerrar, alGuardar }: Props) {
  const [rpe, setRpe] = useState(rpeActual);
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState('');

  // La base sabe quién es el atleta por su sesión: no hace falta (ni se puede) mandarlo desde acá.
  const tabla = () => supabase.from('sesiones');
  async function hacer(pedido: () => PromiseLike<{ error: { code?: string } | null }>) {
    setOcupado(true);
    setError('');
    const { error } = await pedido();
    // 23505: ya estaba registrado, por ejemplo desde otro celular. Se recarga y listo.
    if (error && error.code !== '23505') {
      setError(mensajeDeError(error));
      setOcupado(false);
    } else await alGuardar();
  }
  const guardar = () =>
    hacer(() => (rpeActual ? tabla().update({ rpe }).eq('fecha', fecha) : tabla().insert({ fecha, rpe })));
  const borrar = () => (confirmando ? hacer(() => tabla().delete().eq('fecha', fecha)) : setConfirmando(true));

  return (
    <Hoja titulo={fecha === hoy() ? '¿Qué tan dura fue?' : fechaLarga(fecha)} alCerrar={alCerrar}>
      <p className="nota"><strong>RPE.</strong> {EXPLICACION_RPE}</p>
      <EscalaRpe opciones={RPE} valor={rpe} alElegir={setRpe} />
      {error && <p className="error" role="alert">{error}</p>}
      <button className="principal" disabled={!rpe || ocupado} onClick={guardar}>
        {rpeActual ? 'Guardar cambio' : 'Guardar sesión'}
      </button>
      {rpeActual && (
        <button className="peligro" disabled={ocupado} onClick={borrar}>
          {confirmando ? 'Tocá de nuevo para borrar' : 'Borrar este registro'}
        </button>
      )}
    </Hoja>
  );
}

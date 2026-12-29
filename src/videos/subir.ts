import { clave, mensajeDeError, SIN_CONEXION, supabase, url } from '../compartido/supabase';
import { DEPOSITO, rutaDe } from './datos';

export type Serie = { ejercicio: string; carga: number | null; repeticiones: number; rpe: number };

const SIN_LUGAR = 'No se pudo guardar el video. Puede que no quede lugar: avisale a JB.';

/** Sube el archivo y registra la serie. Se puede reintentar sin duplicar nada. Devuelve un error o nada. */
export async function subirVideo(
  { id, atleta, video, serie }: { id: string; atleta: string; video: Blob; serie: Serie },
  alAvanzar: (parte: number) => void,
  senal: AbortSignal,
): Promise<string | undefined> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return SIN_CONEXION;
  const error = await enviarArchivo(rutaDe({ id, atleta_id: atleta }), video, data.session.access_token, alAvanzar, senal);
  if (error || senal.aborted) return error;

  const registro = await supabase.from('videos').insert({ id, ...serie });
  // 23505: ya había quedado registrado en un intento anterior.
  if (registro.error && registro.error.code !== '23505') return mensajeDeError(registro.error);
}

/** La librería de Supabase no informa cuánto va subiendo, por eso el pedido se arma a mano. */
function enviarArchivo(ruta: string, video: Blob, permiso: string, alAvanzar: (parte: number) => void, senal: AbortSignal) {
  return new Promise<string | undefined>((listo) => {
    const pedido = new XMLHttpRequest();
    pedido.open('POST', `${url}/storage/v1/object/${DEPOSITO}/${ruta}`);
    pedido.setRequestHeader('apikey', clave);
    pedido.setRequestHeader('Authorization', `Bearer ${permiso}`);
    pedido.setRequestHeader('Content-Type', 'video/mp4');
    pedido.upload.onprogress = (e) => alAvanzar(e.loaded / e.total);
    pedido.onload = () => {
      // "Duplicate": el archivo ya había subido y se cortó justo después.
      const subido = pedido.status === 200 || pedido.responseText.includes('Duplicate');
      listo(subido ? undefined : SIN_LUGAR);
    };
    pedido.onerror = () => listo(SIN_CONEXION);
    pedido.onabort = () => listo(undefined);
    senal.addEventListener('abort', () => pedido.abort());
    pedido.send(video);
  });
}

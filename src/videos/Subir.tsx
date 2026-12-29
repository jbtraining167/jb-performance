import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { EscalaRpe } from '../compartido/EscalaRpe';
import { EXPLICACION_RPE_SERIE, RPE_SERIE } from '../compartido/rpe';
import { useSesion } from '../compartido/Sesion';
import { mensajeDeError, supabase } from '../compartido/supabase';
import { useCarga, type Resultado } from '../compartido/useCarga';
import { usePantallaEncendida } from '../compartido/usePantallaEncendida';
import { Volver } from '../compartido/Volver';
import { achicar, ErrorVideo } from './achicar';
import { leerCarga } from './datos';
import { subirVideo } from './subir';

type Elegido = { id: string; vista: string; listo: Promise<Blob>; cancelar: () => void };

/** Los ejercicios que ya usó, para no escribirlos de nuevo, y si queda lugar para más videos. */
async function traerPrevio(): Promise<Resultado<{ ejercicios: string[]; lleno: boolean }>> {
  const [previos, espacio] = await Promise.all([
    supabase.from('videos').select('ejercicio').order('creado_en', { ascending: false }).limit(100),
    supabase.rpc('espacio_videos'),
  ]);
  const error = previos.error ?? espacio.error;
  if (error) return { error: mensajeDeError(error) };
  return { datos: { ejercicios: [...new Set(previos.data!.map((v) => v.ejercicio as string))], lleno: espacio.data >= 100 } };
}

export function Subir() {
  const irA = useNavigate();
  const atleta = useSesion().perfil!.id;
  const { datos: previo } = useCarga(traerPrevio);
  const [elegido, setElegido] = useState<Elegido | null>(null);
  const [rpe, setRpe] = useState<number>();
  const [preparado, setPreparado] = useState(0);
  const [subido, setSubido] = useState<number | null>(null);
  const [envio, setEnvio] = useState<AbortController | null>(null);
  const [error, setError] = useState('');
  const [errorVideo, setErrorVideo] = useState('');
  usePantallaEncendida();

  // Al salir de la pantalla se corta lo que esté en marcha.
  const enMarcha = useRef<{ elegido: Elegido | null; envio: AbortController | null }>({ elegido, envio });
  useEffect(() => void (enMarcha.current = { elegido, envio }), [elegido, envio]);
  useEffect(() => () => {
    enMarcha.current.elegido?.cancelar();
    enMarcha.current.envio?.abort();
  }, []);

  // El video se empieza a achicar apenas se elige, mientras el atleta completa los datos.
  function elegir(archivo: File) {
    elegido?.cancelar();
    setError('');
    setErrorVideo('');
    setPreparado(0);
    const corte = new AbortController();
    const vista = URL.createObjectURL(archivo);
    const listo = achicar(archivo, (parte) => !corte.signal.aborted && setPreparado(parte), corte.signal);
    setElegido({
      id: crypto.randomUUID(),
      vista,
      listo,
      cancelar: () => {
        corte.abort();
        URL.revokeObjectURL(vista);
      },
    });
    listo.catch((e) => {
      if (corte.signal.aborted) return;
      setErrorVideo(e instanceof ErrorVideo ? e.message : 'No pudimos preparar ese video. Probá de nuevo o elegí otro.');
      setElegido(null);
      setEnvio(null);
    });
  }

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const carga = leerCarga(String(datos.get('carga')));
    if (carga === undefined) return setError('Escribí la carga en kilos, solo el número. Por ejemplo: 82,5.');
    const serie = { ejercicio: String(datos.get('ejercicio')).trim(), carga, repeticiones: Number(datos.get('repeticiones')), rpe: rpe! };

    const corte = new AbortController();
    setError('');
    setSubido(null);
    setEnvio(corte);
    const video = await elegido!.listo.catch(() => null); // el motivo ya se muestra en "elegir"
    if (!video || corte.signal.aborted) return;
    setSubido(0);
    const fallo = await subirVideo({ id: elegido!.id, atleta, video, serie }, setSubido, corte.signal);
    if (corte.signal.aborted) return;
    if (!fallo) return irA('/videos', { replace: true });
    setError(fallo);
    setEnvio(null);
  }

  return (
    <>
      <Volver a="/videos" texto="Videos" />
      <header className="titulo"><h1>Subir video</h1></header>
      {previo?.lleno && <p className="recuadro alerta">No queda lugar para más videos. Avisale a JB.</p>}

      <form onSubmit={enviar}>
        {elegido && <video className="vista" src={`${elegido.vista}#t=0.01`} controls muted playsInline preload="metadata" />}
        <label className={elegido ? 'secundario' : 'elegir'}>
          {elegido ? 'Cambiar video' : <><strong>Elegir o grabar video</strong><small>Una serie, hasta 1 minuto. Se sube sin sonido.</small></>}
          <input
            type="file"
            accept="video/*"
            onChange={(e) => {
              const archivo = e.target.files?.[0];
              e.target.value = ''; // permite volver a elegir el mismo
              if (archivo) elegir(archivo);
            }}
          />
        </label>
        {errorVideo && <p className="error" role="alert">{errorVideo}</p>}
        <label>
          Ejercicio
          <input name="ejercicio" list="ejercicios" required minLength={2} maxLength={60} pattern=".*\S.*\S.*" autoComplete="off" />
          <datalist id="ejercicios">{previo?.ejercicios.map((x) => <option key={x} value={x} />)}</datalist>
        </label>
        <div className="dos">
          <label>Carga en kilos<input name="carga" inputMode="decimal" placeholder="Sin peso" maxLength={6} autoComplete="off" /></label>
          <label>Repeticiones<input name="repeticiones" type="number" inputMode="numeric" required min={1} max={200} /></label>
        </div>
        <div className="grupo">
          <p className="nota"><strong>RPE.</strong> {EXPLICACION_RPE_SERIE}</p>
          <EscalaRpe opciones={RPE_SERIE} valor={rpe} alElegir={setRpe} />
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="principal" disabled={!elegido || !rpe || previo?.lleno}>Subir video</button>
      </form>

      {envio && (
        <Progreso
          titulo={subido === null ? 'Preparando' : 'Subiendo'}
          parte={subido ?? preparado}
          alCancelar={() => {
            envio.abort();
            setEnvio(null);
          }}
        />
      )}
    </>
  );
}

/** Tapa toda la pantalla, para que no se toque otra cosa mientras sube. */
function Progreso({ titulo, parte, alCancelar }: { titulo: string; parte: number; alCancelar: () => void }) {
  const texto = `${Math.floor(parte * 100)}%`;
  return (
    <div className="marcha preparacion" role="dialog" aria-modal="true" aria-label={titulo}>
      <header><span>Subir video</span></header>
      <div className="centro">
        <h1>{titulo}</h1>
        <p className="numeros" style={{ '--cifras': 4, '--puntos': 0 } as CSSProperties}>{texto}</p>
        <p className="siguiente">No cierres la app hasta que termine.</p>
      </div>
      <div className="avance"><i style={{ transform: `scaleX(${parte})` }} /></div>
      <footer><button className="secundario" onClick={alCancelar}>Cancelar</button></footer>
    </div>
  );
}

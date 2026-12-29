import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { fechaCorta, fechaLarga } from '../compartido/fechas';
import { Cargando, Reintentar } from '../compartido/Reintentar';
import { useSesion } from '../compartido/Sesion';
import { useCarga } from '../compartido/useCarga';
import { Volver } from '../compartido/Volver';
import { reloj } from '../timers/motor';
import { agregarNota, borrarNota, borrarVideo, enviarCorreccion, marcarVisto, rutaDe, textoSerie, traerVideo } from './datos';
import { Reproductor, useReproductor } from './Reproductor';

/** La misma pantalla para los dos: el administrador escribe la corrección y el atleta la lee. */
export function VerVideo() {
  const admin = useSesion().perfil!.rol === 'admin';
  const id = useParams().id!;
  const irAPantalla = useNavigate();
  const { datos, error, recargar } = useCarga(useCallback(() => traerVideo(id), [id]));
  const r = useReproductor();
  const [escribiendo, setEscribiendo] = useState<{ segundo: number | null } | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState('');

  const corregido = Boolean(datos?.video.corregido_en);
  useEffect(() => {
    if (corregido && !admin) marcarVisto(id);
  }, [corregido, admin, id]);

  const volver = <Volver a="/videos" texto="Videos" />;
  if (!datos) return <>{volver}{error ? <Reintentar mensaje={error} hacer={recargar} /> : <Cargando />}</>;
  const { video, notas } = datos;

  /** Hace un cambio en la base y después actualiza la pantalla. */
  async function hacer(cambio: () => Promise<string | undefined>, alTerminar: () => unknown = recargar) {
    setOcupado(true);
    setFallo('');
    const mensaje = await cambio();
    if (mensaje) setFallo(mensaje);
    else await alTerminar();
    setOcupado(false);
    return !mensaje;
  }
  async function guardarNota(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const texto = String(new FormData(e.currentTarget).get('texto'));
    if (await hacer(() => agregarNota(id, escribiendo!.segundo, texto))) setEscribiendo(null);
  }
  function anotar(segundo: number | null) {
    r.ref.current?.pause();
    setEscribiendo({ segundo });
  }

  return (
    <>
      {volver}
      <header className="titulo">
        <h1>{video.ejercicio}</h1>
        <p>{admin && `${video.atleta} · `}{textoSerie(video)}</p>
        <p className="fecha">{fechaLarga(video.fecha)}</p>
      </header>
      {error && <Reintentar mensaje={error} hacer={recargar} />}

      {video.disponible ? (
        <Reproductor ruta={rutaDe(video)} marcas={notas.flatMap((n) => n.segundo ?? [])} r={r} />
      ) : (
        <p className="recuadro">El video ya se borró. {corregido && 'La corrección queda guardada.'}</p>
      )}

      {admin && !escribiendo && (
        <div className="dos">
          {video.disponible && <button className="secundario" onClick={() => anotar(r.segundo)}>Anotar en {reloj(r.segundo)}</button>}
          <button className="secundario" onClick={() => anotar(null)}>Comentario general</button>
        </div>
      )}
      {escribiendo && (
        <form className="recuadro" onSubmit={guardarNota}>
          <label>
            {escribiendo.segundo === null ? 'Comentario general' : `Nota en ${reloj(escribiendo.segundo)}`}
            <textarea name="texto" rows={3} required maxLength={1000} autoFocus />
          </label>
          <button className="principal" disabled={ocupado}>Guardar nota</button>
          <button type="button" className="secundario" onClick={() => setEscribiendo(null)}>Cancelar</button>
        </form>
      )}

      {(notas.length > 0 || corregido) && (
        <section className="grupo">
          <h2>Corrección</h2>
          <ul className="notas">
            {notas.map((n) => (
              <li key={n.id}>
                {n.segundo === null ? (
                  <span className="momento">General</span>
                ) : (
                  <button
                    className="momento"
                    disabled={!video.disponible}
                    aria-label={`Ir a ${reloj(n.segundo)}`}
                    onClick={() => {
                      r.irA(n.segundo!);
                      r.ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                    }}
                  >
                    {reloj(n.segundo)}
                  </button>
                )}
                <p>{n.texto}</p>
                {admin && <button className="enlace" disabled={ocupado} onClick={() => hacer(() => borrarNota(n.id))}>Borrar</button>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!admin && !corregido && <p className="nota">Cuando JB lo corrija, las notas aparecen acá.</p>}
      {corregido && video.disponible && (
        <p className="nota">{admin && 'Corrección enviada. '}El video se borra el {fechaCorta(video.se_borra!)}. La corrección queda.</p>
      )}
      {fallo && <p className="error" role="alert">{fallo}</p>}

      {admin && !corregido && (
        <>
          <button
            className="principal"
            disabled={ocupado || notas.length === 0 || escribiendo !== null}
            onClick={() => hacer(() => enviarCorreccion(id), () => irAPantalla('/videos', { replace: true }))}
          >
            Enviar corrección
          </button>
          {notas.length === 0 && <p className="nota">Escribí al menos una nota para poder enviarla. {video.atleta} la ve recién cuando la enviás.</p>}
        </>
      )}
      {(admin || !corregido) && (
        <button
          className="peligro"
          disabled={ocupado}
          onClick={() => (confirmando ? hacer(() => borrarVideo(video), () => irAPantalla('/videos', { replace: true })) : setConfirmando(true))}
        >
          {confirmando ? 'Tocá de nuevo para borrar' : 'Borrar video'}
        </button>
      )}
    </>
  );
}

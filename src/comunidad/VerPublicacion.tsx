import { useCallback, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Cargando, Reintentar } from '../compartido/Reintentar';
import { useSesion } from '../compartido/Sesion';
import { useCarga } from '../compartido/useCarga';
import { Volver } from '../compartido/Volver';
import { borrarComentario, borrarPublicacion, comentar, fijar, traerPublicacion } from './datos';
import { Autor, Tarjeta, Texto } from './Tarjeta';

export function VerPublicacion() {
  const { id: yo, rol } = useSesion().perfil!;
  const admin = rol === 'admin';
  const id = useParams().id!;
  const irA = useNavigate();
  const { datos, error, recargar } = useCarga(useCallback(() => traerPublicacion(id), [id]));
  const [texto, setTexto] = useState('');
  const [borrando, setBorrando] = useState(''); // lo que se tocó una vez y espera confirmación
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState('');

  const volver = <Volver a="/comunidad" texto="Comunidad" />;
  if (!datos) return <>{volver}{error ? <Reintentar mensaje={error} hacer={recargar} /> : <Cargando />}</>;
  const { publicacion: p, comentarios } = datos;

  /** Hace un cambio en la base y después actualiza la pantalla. */
  async function hacer(cambio: () => Promise<string | undefined>, alTerminar: () => unknown = recargar) {
    setOcupado(true);
    setFallo('');
    const mensaje = await cambio();
    if (mensaje) setFallo(mensaje);
    else await alTerminar();
    setBorrando('');
    setOcupado(false);
    return !mensaje;
  }
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (await hacer(() => comentar(id, texto))) setTexto('');
  }

  return (
    <>
      {volver}
      {error && <Reintentar mensaje={error} hacer={recargar} />}
      <Tarjeta p={p} />

      <section className="grupo">
        <h2>Comentarios</h2>
        {comentarios.length === 0 && <p className="nota">Todavía no hay comentarios.</p>}
        <ul className="comentarios">
          {comentarios.map((c) => (
            <li key={c.id}>
              <Autor de={c}>
                {(admin || c.autor_id === yo) && (
                  <button
                    className="enlace"
                    disabled={ocupado}
                    onClick={() => (borrando === c.id ? hacer(() => borrarComentario(c.id)) : setBorrando(c.id))}
                  >
                    {borrando === c.id ? '¿Borrar?' : 'Borrar'}
                  </button>
                )}
              </Autor>
              <Texto>{c.texto}</Texto>
            </li>
          ))}
        </ul>
        <form onSubmit={enviar}>
          <label>
            Tu comentario
            <textarea rows={2} required maxLength={1000} value={texto} onChange={(e) => setTexto(e.target.value)} />
          </label>
          {fallo && <p className="error" role="alert">{fallo}</p>}
          <button className="principal" disabled={ocupado || !texto.trim()}>Comentar</button>
        </form>
      </section>

      {admin && (
        <button className="secundario" disabled={ocupado} onClick={() => hacer(() => fijar(id, !p.fijada))}>
          {p.fijada ? 'Dejar de fijar' : 'Fijar arriba'}
        </button>
      )}
      {(admin || p.autor_id === yo) && (
        <button
          className="peligro"
          disabled={ocupado}
          onClick={() =>
            borrando === id ? hacer(() => borrarPublicacion(p), () => irA('/comunidad', { replace: true })) : setBorrando(id)
          }
        >
          {borrando === id ? 'Tocá de nuevo para borrar' : 'Borrar publicación'}
        </button>
      )}
    </>
  );
}

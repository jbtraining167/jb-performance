import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Cargando, Reintentar } from '../compartido/Reintentar';
import { useSesion } from '../compartido/Sesion';
import { useCarga } from '../compartido/useCarga';
import { esNueva, leidoHasta, marcarLeido, traerPublicaciones } from './datos';
import { Tarjeta } from './Tarjeta';

const TANDA = 20;

export function Comunidad() {
  const yo = useSesion().perfil!.id;
  const [limite, setLimite] = useState(TANDA);
  const [leido] = useState(() => leidoHasta(yo)); // el de antes de entrar, para marcar las nuevas
  const { datos: publicaciones, error, recargar } = useCarga(useCallback(() => traerPublicaciones(limite), [limite]));
  useEffect(() => {
    if (publicaciones) marcarLeido(yo, publicaciones);
  }, [publicaciones, yo]);

  return (
    <>
      <header className="titulo con-accion">
        <h1>Comunidad</h1>
        <Link className="boton principal" to="/comunidad/publicar">Publicar</Link>
      </header>
      <Link className="boton secundario" to="/comunidad/integrantes">Ver integrantes</Link>
      {error ? <Reintentar mensaje={error} hacer={recargar} /> : !publicaciones && <Cargando />}

      {publicaciones?.length === 0 && (
        <p className="recuadro">Todavía no hay publicaciones. Presentate, contá cómo venís o compartí una foto del entrenamiento.</p>
      )}
      {publicaciones?.map((p) => (
        <Tarjeta key={p.id} p={p} nueva={esNueva(p, yo, leido)}>
          <Link className="comentar" to={`/comunidad/${p.id}`}>
            {p.comentarios === 0 ? 'Comentar' : p.comentarios === 1 ? '1 comentario' : `${p.comentarios} comentarios`}
          </Link>
        </Tarjeta>
      ))}

      {publicaciones?.length === limite && (
        <button className="secundario" onClick={() => setLimite(limite + TANDA)}>Ver anteriores</button>
      )}
    </>
  );
}

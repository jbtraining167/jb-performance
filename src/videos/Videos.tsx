import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { haceCuanto } from '../compartido/fechas';
import { Cargando, Reintentar } from '../compartido/Reintentar';
import { useSesion } from '../compartido/Sesion';
import { useCarga } from '../compartido/useCarga';
import { Volver } from '../compartido/Volver';
import { textoSerie, traerVideos, yaVisto, type Video } from './datos';

const TANDA = 50;

export function Videos() {
  const admin = useSesion().perfil!.rol === 'admin';
  const atleta = useSearchParams()[0].get('atleta'); // desde la ficha, el administrador ve los de uno solo
  const [limite, setLimite] = useState(TANDA);
  const { datos: videos, error, recargar } = useCarga(useCallback(() => traerVideos(limite, atleta), [limite, atleta]));

  const pendientes = videos?.filter((v) => !v.corregido_en) ?? [];
  const corregidos = videos?.filter((v) => v.corregido_en) ?? [];

  return (
    <>
      {atleta && <Volver a={`/atletas/${atleta}`} texto="Ficha" />}
      <header className="titulo con-accion">
        <div>
          <h1>Videos</h1>
          {atleta && videos?.[0] && <p>{videos[0].atleta}</p>}
        </div>
        {!admin && <Link className="boton principal" to="/videos/subir">Subir video</Link>}
      </header>
      {error ? <Reintentar mensaje={error} hacer={recargar} /> : !videos && <Cargando />}

      {videos?.length === 0 && (
        <p className="recuadro">
          {admin
            ? 'Todavía no hay videos. Cuando un atleta suba uno, aparece acá para que lo corrijas.'
            : 'Todavía no subiste videos. Grabá una serie, contá qué hiciste y JB te la corrige.'}
        </p>
      )}

      {/* El administrador empieza por el que más espera. */}
      <Lista titulo={admin ? 'Por corregir' : 'Esperando corrección'} videos={admin ? pendientes.toReversed() : pendientes} admin={admin} />
      <Lista titulo="Corregidos" videos={corregidos} admin={admin} />

      {videos?.length === limite && (
        <button className="secundario" onClick={() => setLimite(limite + TANDA)}>Ver anteriores</button>
      )}
    </>
  );
}

function Lista({ titulo, videos, admin }: { titulo: string; videos: Video[]; admin: boolean }) {
  if (videos.length === 0) return null;
  return (
    <section className="grupo">
      <h2>{titulo}</h2>
      <ul className="lista">
        {videos.map((v) => {
          const nueva = !admin && v.corregido_en && !yaVisto(v.id);
          return (
            <li key={v.id}>
              <Link to={`/videos/${v.id}`}>
                <span>
                  <strong>{admin ? v.atleta : v.ejercicio}</strong>
                  {admin && <span className="ejercicio">{v.ejercicio}</span>}
                  <small>{textoSerie(v)}</small>
                </span>
                {nueva ? <b className="nueva">Nueva</b> : <small>{haceCuanto(v.fecha)}</small>}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

import { useCallback } from 'react';
import { Link, useParams } from 'react-router';
import { Cargando, Reintentar } from '../compartido/Reintentar';
import { useSesion } from '../compartido/Sesion';
import { useCarga } from '../compartido/useCarga';
import { Volver } from '../compartido/Volver';
import { traerIntegrante } from '../perfil/datos';
import { Presentacion } from '../perfil/Presentacion';
import { Avatar } from './Foto';
import { Coach } from './Tarjeta';

/** El perfil de alguien, como lo ven los demás. */
export function Integrante() {
  const { id: yo, rol } = useSesion().perfil!;
  const id = useParams().id!;
  const { datos: i, error, recargar } = useCarga(useCallback(() => traerIntegrante(id), [id]));
  const volver = <Volver a="/comunidad/integrantes" texto="Integrantes" />;
  if (!i) return <>{volver}{error ? <Reintentar mensaje={error} hacer={recargar} /> : <Cargando />}</>;
  return (
    <>
      {volver}
      <header className="titulo de-perfil">
        <Avatar de={i} grande />
        <h1>{i.nombre}</h1>
        <p>{i.rol === 'admin' ? <Coach /> : i.deporte}</p>
      </header>
      {!i.activo && <p className="recuadro">Ya no está en la comunidad.</p>}
      <Presentacion de={i} />
      {id === yo && <Link className="boton secundario" to="/perfil">Editar mi perfil</Link>}
      {rol === 'admin' && id !== yo && <Link className="boton secundario" to={`/atletas/${id}`}>Ver su ficha</Link>}
    </>
  );
}

import { Link } from 'react-router';
import { Cargando, Reintentar } from '../compartido/Reintentar';
import { useCarga } from '../compartido/useCarga';
import { Volver } from '../compartido/Volver';
import { traerIntegrantes } from '../perfil/datos';
import { Avatar } from './Foto';
import { Coach } from './Tarjeta';

export function Integrantes() {
  const { datos: integrantes, error, recargar } = useCarga(traerIntegrantes);
  return (
    <>
      <Volver a="/comunidad" texto="Comunidad" />
      <header className="titulo"><h1>Integrantes</h1></header>
      {error ? <Reintentar mensaje={error} hacer={recargar} /> : !integrantes && <Cargando />}
      <ul className="lista integrantes">
        {integrantes?.map((i) => (
          <li key={i.id}>
            <Link to={`/comunidad/integrantes/${i.id}`}>
              <Avatar de={i} />
              <span>
                <strong>{i.nombre}{i.rol === 'admin' && <Coach />}</strong>
                <small>{[i.deporte, i.club].filter(Boolean).join(' · ')}</small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

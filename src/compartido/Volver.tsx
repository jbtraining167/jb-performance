import { Link } from 'react-router';
import { Flecha } from './Calendario';

export const Volver = ({ a, texto }: { a: string; texto: string }) => (
  <Link className="volver" to={a}><Flecha hacia="izquierda" />{texto}</Link>
);

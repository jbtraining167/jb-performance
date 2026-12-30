import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cuando } from '../compartido/fechas';
import type { Publicacion } from './datos';
import { Avatar, Foto } from './Foto';

type Firma = Pick<Publicacion, 'autor_id' | 'autor' | 'autor_rol' | 'autor_foto' | 'creado_en'>;

/** Quién escribió y cuándo. Al tocarlo se abre su perfil. */
export const Autor = ({ de, children }: { de: Firma; children?: ReactNode }) => (
  <header className="autor">
    <Link to={`/comunidad/integrantes/${de.autor_id}`}>
      <Avatar de={{ id: de.autor_id, nombre: de.autor, foto: de.autor_foto }} />
      <span>
        <strong>{de.autor}{de.autor_rol === 'admin' && <Coach />}</strong>
        <small>{cuando(de.creado_en)}</small>
      </span>
    </Link>
    {children}
  </header>
);

export const Coach = () => <b className="coach">Coach</b>;

/** Las direcciones web se pueden tocar; el resto se muestra tal cual. */
export const Texto = ({ children }: { children: string }) => (
  <p className="texto">
    {children.split(/(https?:\/\/[^\s]+)/).map((parte, i) =>
      i % 2 ? <a key={i} href={parte} target="_blank" rel="noopener noreferrer">{parte}</a> : parte,
    )}
  </p>
);

export const Tarjeta = ({ p, nueva, children }: { p: Publicacion; nueva?: boolean; children?: ReactNode }) => (
  <article className={`tarjeta${p.fijada ? ' fijada' : ''}`}>
    <Autor de={p}>{p.fijada ? <small className="marca-fija">Fijada</small> : nueva && <b className="nueva">Nueva</b>}</Autor>
    {p.texto && <Texto>{p.texto}</Texto>}
    {p.con_foto && <Foto autor={p.autor_id} id={p.id} texto={`Foto de ${p.autor}`} />}
    {children}
  </article>
);

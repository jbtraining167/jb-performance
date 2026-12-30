import { Texto } from '../comunidad/Tarjeta';
import { fechaCorta } from '../compartido/fechas';
import { edad, type DatosPrivados, type Integrante } from './datos';

/** Lo que alguien cuenta de sí. Lo que no completó, no aparece. */
export function Presentacion({ de }: { de: Integrante }) {
  return (
    <>
      <Ficha filas={[['Club', de.club], ['Puesto', de.puesto]]} />
      {de.descripcion && <Texto>{de.descripcion}</Texto>}
      {(de.instagram || de.whatsapp) && (
        <div className="dos">
          {de.instagram && <Afuera a={`https://instagram.com/${de.instagram}`}>Instagram</Afuera>}
          {de.whatsapp && <Afuera a={`https://wa.me/${de.whatsapp}`}>WhatsApp</Afuera>}
        </div>
      )}
    </>
  );
}

export const Privados = ({ de }: { de: DatosPrivados }) => (
  <Ficha
    filas={[
      ['Edad', de.nacimiento && `${edad(de.nacimiento)} años, cumple el ${fechaCorta(de.nacimiento)}`],
      ['Peso', de.peso && `${de.peso.toLocaleString('es-AR')} kg`],
      ['Altura', de.altura && `${(de.altura / 100).toLocaleString('es-AR', { minimumFractionDigits: 2 })} m`],
      ['Objetivo', de.objetivo],
      ['Lesiones', de.lesiones],
    ]}
  />
);

function Ficha({ filas }: { filas: [string, string | number | null][] }) {
  const completas = filas.filter(([, valor]) => valor);
  if (completas.length === 0) return null;
  return <dl className="ficha">{completas.map(([nombre, valor]) => <div key={nombre}><dt>{nombre}</dt><dd>{valor}</dd></div>)}</dl>;
}

const Afuera = ({ a, children }: { a: string; children: string }) => (
  <a className="boton secundario" href={a} target="_blank" rel="noopener noreferrer">{children}</a>
);

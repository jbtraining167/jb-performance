import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Reintentar } from '../compartido/Reintentar';
import { Volver } from '../compartido/Volver';
import { administrar, traerAtleta, type DatosAtleta } from './datos';

/** Contraseña al azar, sin letras que se confundan al leerla (l, 1, o, 0, i). */
function generarClave() {
  const letras = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint32Array(10)), (n) => letras[n % letras.length]).join('');
}

/** Sirve para crear (sin id en la dirección) y para editar (con id). */
export function Formulario() {
  const { id } = useParams();
  const irA = useNavigate();
  const [datos, setDatos] = useState<DatosAtleta | null>(
    id ? null : { nombre: '', email: '', deporte: '', clave: generarClave() },
  );
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [creado, setCreado] = useState(false);

  async function cargar() {
    const r = await traerAtleta(id!);
    setError(r.error ?? '');
    if (r.datos) setDatos({ nombre: r.datos.nombre, email: r.datos.email, deporte: r.datos.deporte ?? '', clave: '' });
  }
  useEffect(() => {
    if (id) void cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const volver = <Volver a={id ? `/atletas/${id}` : '/'} texto={id ? 'Volver a la ficha' : 'Atletas'} />;
  if (!datos) return <>{volver}{error && <Reintentar mensaje={error} hacer={cargar} />}</>;
  if (creado) return <Acceso datos={datos} />;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setError('');
    const r = await administrar(id ? { accion: 'editar', id, ...datos! } : { accion: 'crear', ...datos! });
    setOcupado(false);
    if (r.error) setError(r.error);
    else if (id && !datos!.clave) irA(`/atletas/${id}`);
    else setCreado(true); // hay una contraseña nueva para pasarle
  }

  const campo = (clave: keyof DatosAtleta) => ({
    value: datos[clave],
    onChange: (e: { target: { value: string } }) => setDatos({ ...datos, [clave]: e.target.value }),
  });

  return (
    <>
      {volver}
      <header className="titulo"><h1>{id ? 'Editar atleta' : 'Nuevo atleta'}</h1></header>
      <form onSubmit={enviar}>
        <label>Nombre y apellido<input {...campo('nombre')} required minLength={2} maxLength={80} autoComplete="off" /></label>
        <label>Email<input {...campo('email')} type="email" required autoComplete="off" autoCapitalize="none" /></label>
        <label>Deporte (opcional)<input {...campo('deporte')} maxLength={60} autoComplete="off" /></label>
        <label>
          {id ? 'Contraseña nueva (vacío: no cambia)' : 'Contraseña inicial'}
          <span className="con-boton">
            <input {...campo('clave')} required={!id} minLength={8} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            <button type="button" className="enlace" onClick={() => setDatos({ ...datos, clave: generarClave() })}>Generar</button>
          </span>
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="principal" disabled={ocupado}>{id ? 'Guardar cambios' : 'Crear atleta'}</button>
      </form>
    </>
  );
}

/** Última pantalla: los datos para pasarle al atleta. La contraseña no se vuelve a mostrar. */
function Acceso({ datos }: { datos: DatosAtleta }) {
  const [copiado, setCopiado] = useState(false);
  const texto = [
    'JB PERFORMANCE SYSTEM',
    `Entrá en: ${location.origin}`,
    `Email: ${datos.email.trim().toLowerCase()}`,
    `Contraseña: ${datos.clave}`,
  ].join('\n');

  async function compartir() {
    if (matchMedia('(pointer: coarse)').matches && navigator.share) {
      await navigator.share({ text: texto }).catch(() => {}); // cancelar no es un error
    } else {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
    }
  }
  return (
    <>
      <Volver a="/" texto="Atletas" />
      <header className="titulo">
        <h1>Cuenta lista</h1>
        <p>Mandale estos datos a {datos.nombre.trim()}. La contraseña no se vuelve a mostrar.</p>
      </header>
      <pre className="recuadro acceso">{texto}</pre>
      <button className="principal" onClick={compartir}>{copiado ? 'Copiado' : 'Compartir acceso'}</button>
    </>
  );
}

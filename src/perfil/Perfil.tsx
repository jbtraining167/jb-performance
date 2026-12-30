import { useCallback, useState, type FormEvent } from 'react';
import { ElegirFoto } from '../comunidad/ElegirFoto';
import { borrarFoto, subirFoto } from '../comunidad/fotos';
import { Avatar } from '../comunidad/Foto';
import { hoy } from '../compartido/fechas';
import { Cargando, Reintentar } from '../compartido/Reintentar';
import { useSesion } from '../compartido/Sesion';
import { useCarga } from '../compartido/useCarga';
import {
  guardarFoto, guardarPrivados, guardarPublicos, leerAltura, leerInstagram, leerPeso, leerWhatsapp, traerPerfil,
  type DatosPrivados, type Integrante,
} from './datos';

export function Perfil() {
  const { perfil, salir } = useSesion();
  const { id, nombre } = perfil!;
  const { datos, error, recargar } = useCarga(useCallback(() => traerPerfil(id), [id]));
  return (
    <>
      <header className="titulo">
        <h1>Mi perfil</h1>
        <p>{nombre}</p>
      </header>
      {error ? <Reintentar mensaje={error} hacer={recargar} /> : !datos && <Cargando />}
      {datos && (
        <>
          <MiFoto de={datos.publico} alCambiar={recargar} />
          <Formulario publico={datos.publico} privado={datos.privado} />
        </>
      )}
      <button className="secundario" onClick={salir}>Cerrar sesión</button>
    </>
  );
}

/** La foto se guarda apenas se elige. */
function MiFoto({ de, alCambiar }: { de: Integrante; alCambiar: () => Promise<void> }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  async function cambiar(foto: Blob | null) {
    setOcupado(true);
    setError('');
    const nueva = foto && crypto.randomUUID();
    const fallo = (foto && (await subirFoto(de.id, nueva!, foto))) || (await guardarFoto(nueva));
    if (fallo) setError(fallo);
    else {
      if (de.foto) void borrarFoto(de.id, de.foto);
      await alCambiar();
    }
    setOcupado(false);
  }
  return (
    <section className="grupo mi-foto">
      <Avatar de={de} grande />
      <ElegirFoto lado={480} cuadrada ocupado={ocupado} alElegir={cambiar}>
        {ocupado ? 'Guardando' : de.foto ? 'Cambiar foto' : 'Poner una foto'}
      </ElegirFoto>
      {de.foto && <button className="enlace" disabled={ocupado} onClick={() => cambiar(null)}>Quitar foto</button>}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}

function Formulario({ publico, privado }: { publico: Integrante; privado: DatosPrivados | null }) {
  const atleta = publico.rol === 'atleta';
  const [estado, setEstado] = useState<{ ocupado?: boolean; error?: string; listo?: boolean }>({});

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const escrito = (campo: string) => String(datos.get(campo) ?? '').trim();
    const instagram = leerInstagram(escrito('instagram'));
    const whatsapp = leerWhatsapp(escrito('whatsapp'));
    const peso = leerPeso(escrito('peso'));
    const altura = leerAltura(escrito('altura'));
    if (instagram === undefined) return setEstado({ error: 'Revisá tu Instagram: va solo el usuario, como @juan.perez.' });
    if (whatsapp === undefined) return setEstado({ error: 'Revisá tu WhatsApp: va con el código de área, como 11 2345 6789.' });
    if (peso === undefined) return setEstado({ error: 'Revisá el peso: va en kilos, como 82,5.' });
    if (altura === undefined) return setEstado({ error: 'Revisá la altura: va en centímetros, como 178.' });

    setEstado({ ocupado: true });
    const texto = (campo: string) => escrito(campo) || null;
    const error =
      (await guardarPublicos({ club: texto('club'), puesto: texto('puesto'), descripcion: texto('descripcion'), instagram, whatsapp })) ??
      (atleta
        ? await guardarPrivados({ nacimiento: texto('nacimiento'), peso, altura, objetivo: texto('objetivo'), lesiones: texto('lesiones') })
        : undefined);
    setEstado(error ? { error } : { listo: true });
  }

  return (
    <form onSubmit={enviar} onChange={() => estado.listo && setEstado({})}>
      <div>
        <h2>Lo que ven todos</h2>
        <p className="nota">Completá solo lo que quieras mostrar en la comunidad.</p>
      </div>
      {atleta && (
        <div className="dos">
          <label>Club<input name="club" defaultValue={publico.club ?? ''} maxLength={60} autoComplete="off" /></label>
          <label>Puesto<input name="puesto" defaultValue={publico.puesto ?? ''} maxLength={60} autoComplete="off" /></label>
        </div>
      )}
      <label>
        Sobre vos
        <textarea
          name="descripcion" rows={4} maxLength={600} defaultValue={publico.descripcion ?? ''}
          placeholder={atleta ? 'A qué te dedicás, hace cuánto jugás, qué te gusta' : undefined}
        />
      </label>
      <label>
        Instagram
        <input name="instagram" defaultValue={publico.instagram ? `@${publico.instagram}` : ''} autoCapitalize="none" autoCorrect="off" autoComplete="off" />
      </label>
      <label>
        WhatsApp
        <input name="whatsapp" type="tel" defaultValue={publico.whatsapp ? `+${publico.whatsapp}` : ''} autoComplete="tel" />
        <small>Si lo ponés, cualquiera de la comunidad te puede escribir.</small>
      </label>

      {atleta && (
        <>
          <div>
            <h2>Solo lo ve JB</h2>
            <p className="nota">Los demás atletas no llegan a estos datos.</p>
          </div>
          <label>Fecha de nacimiento<input name="nacimiento" type="date" min="1920-01-01" max={hoy()} defaultValue={privado?.nacimiento ?? ''} /></label>
          <div className="dos">
            <label>Peso en kilos<input name="peso" inputMode="decimal" maxLength={6} defaultValue={privado?.peso?.toLocaleString('es-AR') ?? ''} autoComplete="off" /></label>
            <label>Altura en cm<input name="altura" inputMode="decimal" maxLength={6} defaultValue={privado?.altura ?? ''} autoComplete="off" /></label>
          </div>
          <label>Tu objetivo<textarea name="objetivo" rows={2} maxLength={600} defaultValue={privado?.objetivo ?? ''} /></label>
          <label>
            Lesiones o molestias
            <textarea name="lesiones" rows={2} maxLength={600} defaultValue={privado?.lesiones ?? ''} />
          </label>
        </>
      )}

      {estado.error && <p className="error" role="alert">{estado.error}</p>}
      <button className="principal" disabled={estado.ocupado}>{estado.ocupado ? 'Guardando' : 'Guardar perfil'}</button>
      {estado.listo && <p className="recuadro listo" role="status">Perfil guardado.</p>}
    </form>
  );
}

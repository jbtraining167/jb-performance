import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Avatar } from '../comunidad/Foto';
import { Calendario } from '../compartido/Calendario';
import { haceCuanto } from '../compartido/fechas';
import { Hoja } from '../compartido/Hoja';
import { Cargando, Reintentar } from '../compartido/Reintentar';
import { useCarga } from '../compartido/useCarga';
import { useSesiones } from '../compartido/useSesiones';
import { Volver } from '../compartido/Volver';
import { sinCompletar, traerPerfil } from '../perfil/datos';
import { Presentacion, Privados } from '../perfil/Presentacion';
import { administrar, conAlerta, traerAtleta, type Atleta } from './datos';

export function Ficha() {
  const id = useParams().id!;
  const { datos: atleta, error, recargar } = useCarga(useCallback(() => traerAtleta(id), [id]));
  const [confirmando, setConfirmando] = useState(false);
  const { datos: perfil } = useCarga(useCallback(() => traerPerfil(id), [id]));
  const s = useSesiones(id);

  const volver = <Volver a="/" texto="Atletas" />;
  if (error) return <>{volver}<Reintentar mensaje={error} hacer={recargar} /></>;
  if (!atleta) return <>{volver}<Cargando /></>;

  return (
    <>
      {volver}
      <header className="titulo de-perfil">
        {perfil?.publico.foto && <Avatar de={perfil.publico} grande />}
        <h1>{atleta.nombre}</h1>
        <p>{[atleta.deporte, atleta.email].filter(Boolean).join(' · ')}</p>
      </header>

      {!atleta.activo && <p className="recuadro">Cuenta desactivada: no puede entrar. Sus datos se conservan.</p>}
      {conAlerta(atleta) && <p className="recuadro alerta">Lleva {atleta.dias_sin_registrar} días sin registrar.</p>}

      <dl className="datos">
        <div><dt>Semana</dt><dd>{atleta.sesiones_semana}</dd></div>
        <div><dt>Mes</dt><dd>{atleta.sesiones_mes}</dd></div>
        <div><dt>Último RPE</dt><dd>{atleta.ultimo_rpe ?? '–'}</dd></div>
      </dl>
      {atleta.ultima_fecha && <p className="nota">Último registro: {haceCuanto(atleta.ultima_fecha)}.</p>}

      {s.error && <Reintentar mensaje={s.error} hacer={s.recargar} />}
      {s.sesiones && <Calendario mes={s.mes} alCambiarMes={s.irAMes} sesiones={s.sesiones} />}

      {perfil && (
        <section className="grupo">
          <h2>Perfil</h2>
          {perfil.privado && <Privados de={perfil.privado} />}
          <Presentacion de={perfil.publico} />
          {sinCompletar(perfil) && <p className="nota">Todavía no completó su perfil.</p>}
        </section>
      )}

      <Link className="boton secundario" to={`/videos?atleta=${id}`}>Ver sus videos</Link>
      <Link className="boton secundario" to="editar">Editar datos o contraseña</Link>
      <button className={atleta.activo ? 'peligro' : 'principal'} onClick={() => setConfirmando(true)}>
        {atleta.activo ? 'Desactivar atleta' : 'Reactivar atleta'}
      </button>

      {confirmando && (
        <CambiarEstado
          atleta={atleta}
          alCerrar={() => setConfirmando(false)}
          alTerminar={async () => {
            await recargar();
            setConfirmando(false);
          }}
        />
      )}
    </>
  );
}

function CambiarEstado({ atleta, alCerrar, alTerminar }: { atleta: Atleta; alCerrar: () => void; alTerminar: () => Promise<void> }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  async function confirmar() {
    setOcupado(true);
    const r = await administrar({ accion: 'estado', id: atleta.id, activo: !atleta.activo });
    if (r.error) {
      setError(r.error);
      setOcupado(false);
    } else await alTerminar();
  }
  return (
    <Hoja titulo={atleta.activo ? `¿Desactivar a ${atleta.nombre}?` : `¿Reactivar a ${atleta.nombre}?`} alCerrar={alCerrar}>
      <p>
        {atleta.activo
          ? 'Deja de poder entrar en el momento. Su historial se conserva y podés reactivarlo cuando quieras.'
          : 'Vuelve a entrar con su email y contraseña de siempre.'}
      </p>
      {error && <p className="error" role="alert">{error}</p>}
      <button className={atleta.activo ? 'peligro' : 'principal'} disabled={ocupado} onClick={confirmar}>
        {atleta.activo ? 'Sí, desactivar' : 'Sí, reactivar'}
      </button>
    </Hoja>
  );
}

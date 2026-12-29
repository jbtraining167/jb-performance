import { useState } from 'react';
import { Link } from 'react-router';
import { Cargando, Reintentar } from '../compartido/Reintentar';
import { haceCuanto } from '../compartido/fechas';
import { useCarga } from '../compartido/useCarga';
import { conAlerta, traerAtletas } from './datos';
import { descargarDatos } from './descargar';

export function ListaAtletas() {
  const { datos: atletas, error, recargar } = useCarga(traerAtletas);
  const [descarga, setDescarga] = useState({ ocupada: false, error: '' });

  const activos = atletas?.filter((a) => a.activo) ?? [];
  const desactivados = atletas?.filter((a) => !a.activo) ?? [];
  const alertas = activos.filter(conAlerta).sort((a, b) => b.dias_sin_registrar - a.dias_sin_registrar);

  return (
    <>
      <header className="titulo con-accion">
        <h1>Atletas</h1>
        <Link className="boton principal" to="/atletas/nuevo">Nuevo atleta</Link>
      </header>
      {error ? <Reintentar mensaje={error} hacer={recargar} /> : !atletas && <Cargando />}

      {atletas?.length === 0 && (
        <p className="recuadro">Todavía no hay atletas. Tocá «Nuevo atleta» para crear la primera cuenta.</p>
      )}

      {alertas.length > 0 && (
        <section className="alertas">
          <h2>5 días o más sin registrar</h2>
          <ul className="lista">
            {alertas.map((a) => (
              <li key={a.id}>
                <Link to={`/atletas/${a.id}`}>
                  <strong>{a.nombre}</strong>
                  <span className="dias-alerta">{a.dias_sin_registrar} días</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {activos.length > 0 && (
        <section>
          <div className="fila encabezado" aria-hidden="true">
            <span>Atleta</span><span>Semana</span><span>Mes</span><span>RPE</span>
          </div>
          <ul className="lista">
            {activos.map((a) => (
              <li key={a.id}>
                <Link
                  className="fila"
                  to={`/atletas/${a.id}`}
                  aria-label={`${a.nombre}: ${a.sesiones_semana} sesiones esta semana, ${a.sesiones_mes} este mes, último RPE ${a.ultimo_rpe ?? 'sin datos'}`}
                >
                  <span>
                    <strong>{a.nombre}</strong>
                    <small>{a.ultima_fecha ? `Último registro ${haceCuanto(a.ultima_fecha)}` : 'Sin registros'}</small>
                  </span>
                  <b>{a.sesiones_semana}</b>
                  <b>{a.sesiones_mes}</b>
                  <b className="rpe">{a.ultimo_rpe ?? '–'}</b>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {desactivados.length > 0 && (
        <details>
          <summary>Desactivados ({desactivados.length})</summary>
          <ul className="lista">
            {desactivados.map((a) => (
              <li key={a.id}><Link to={`/atletas/${a.id}`}><strong>{a.nombre}</strong></Link></li>
            ))}
          </ul>
        </details>
      )}

      {atletas && atletas.length > 0 && (
        <>
          <button
            className="secundario"
            disabled={descarga.ocupada}
            onClick={async () => {
              setDescarga({ ocupada: true, error: '' });
              setDescarga({ ocupada: false, error: (await descargarDatos(atletas)) ?? '' });
            }}
          >
            {descarga.ocupada ? 'Preparando el archivo' : 'Descargar copia de los datos'}
          </button>
          {descarga.error && <p className="error" role="alert">{descarga.error}</p>}
        </>
      )}
    </>
  );
}

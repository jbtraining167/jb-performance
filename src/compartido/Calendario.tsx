import { cuadricula, fechaLarga, hoy, mesDe, nombreMes, sumarMeses } from './fechas';
import { nivelRpe } from './rpe';

type Props = {
  mes: string;
  alCambiarMes: (mes: string) => void;
  /** RPE de cada día entrenado. */
  sesiones: Map<string, number>;
  /** Si falta, el calendario es solo de lectura. */
  alTocarDia?: (fecha: string) => void;
};

export function Calendario({ mes, alCambiarMes, sesiones, alTocarDia }: Props) {
  const actual = hoy();
  const enEsteMes = [...sesiones.keys()].filter((f) => mesDe(f) === mes).length;

  return (
    <section className="calendario" aria-label="Calendario de sesiones">
      <header>
        <button className="flecha" aria-label="Mes anterior" onClick={() => alCambiarMes(sumarMeses(mes, -1))}>
          <Flecha hacia="izquierda" />
        </button>
        <div>
          <h2>{nombreMes(mes)}</h2>
          <p>{enEsteMes === 1 ? '1 sesión' : `${enEsteMes} sesiones`}</p>
        </div>
        <button
          className="flecha"
          aria-label="Mes siguiente"
          disabled={mes >= mesDe(actual)}
          onClick={() => alCambiarMes(sumarMeses(mes, 1))}
        >
          <Flecha hacia="derecha" />
        </button>
      </header>

      <div className="dias-semana" aria-hidden="true">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <span key={i}>{d}</span>)}
      </div>
      <div className="dias">
        {cuadricula(mes).map((fecha, i) => {
          if (!fecha) return <span key={i} />;
          const rpe = sesiones.get(fecha);
          const clase = `dia${rpe ? ` ${nivelRpe(rpe)}` : ''}${fecha === actual ? ' hoy' : ''}`;
          const contenido = (
            <>
              <span className="numero">{Number(fecha.slice(8))}</span>
              {rpe && <strong>{rpe}</strong>}
            </>
          );
          const descripcion = `${fechaLarga(fecha)}: ${rpe ? `entrenó, RPE ${rpe}` : 'sin registro'}`;
          return alTocarDia ? (
            <button key={fecha} className={clase} disabled={fecha > actual} aria-label={descripcion} onClick={() => alTocarDia(fecha)}>
              {contenido}
            </button>
          ) : (
            <div key={fecha} className={clase} role="img" aria-label={descripcion}>{contenido}</div>
          );
        })}
      </div>
      <p className="nota">El número grande es el RPE de esa sesión.</p>
    </section>
  );
}

export const Flecha = ({ hacia }: { hacia: 'izquierda' | 'derecha' }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
    <path d={hacia === 'izquierda' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
  </svg>
);

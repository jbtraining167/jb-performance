import { useState, type CSSProperties } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { esModo, leerConfig, MODOS } from './modos';
import { armarFases, duracionTotal, numeros, reloj, type Modo } from './motor';
import { sonidoActivado } from './sonido';
import { useCorrida } from './useCorrida';
import { usePantallaEncendida } from '../compartido/usePantallaEncendida';

export function Correr() {
  const { modo } = useParams();
  if (!esModo(modo)) return <Navigate to="/timers" replace />;
  // Si se recargó la página, el celular no deja sonar hasta el próximo toque: se vuelve a la configuración.
  if (!sonidoActivado()) return <Navigate to={`/timers/${modo}`} replace />;
  return <EnMarcha modo={modo} />;
}

function EnMarcha({ modo }: { modo: Modo }) {
  const irA = useNavigate();
  const [fases] = useState(() => armarFases(modo, leerConfig(modo)));
  const [vueltas, setVueltas] = useState(0);
  const encendida = usePantallaEncendida();
  const c = useCorrida(fases);

  const total = duracionTotal(fases);
  const rondas = fases.at(-1)!.ronda;
  const siguiente = fases[c.indice + 1];
  const trabajando = c.fase.tipo !== 'preparacion';
  const terminado = c.estado === 'terminado';
  const salir = () => irA(-1);

  // Al terminar: el tiempo logrado en For Time, las rondas en AMRAP, el total en el resto.
  const resultado =
    modo === 'fortime' ? reloj(Math.min(c.pasado, c.fase.dura) / 1000)
    : modo === 'amrap' && vueltas > 0 ? String(vueltas)
    : reloj((total - (fases[0].tipo === 'preparacion' ? fases[0].dura : 0)) / 1000);
  const grandes = terminado ? resultado : numeros(c.fase, c.pasado, c.restante);

  return (
    <main className={`marcha ${terminado ? 'fin' : c.fase.tipo} ${c.estado}`}>
      <header>
        <span>{MODOS[modo].nombre}</span>
        {rondas && !terminado && <span>Ronda {c.fase.ronda ?? 1} / {rondas}</span>}
      </header>

      <div className="centro">
        <h1>{terminado ? 'Terminado' : c.estado === 'pausado' ? 'En pausa' : c.fase.titulo}</h1>
        <Numeros texto={grandes} />
        <p className="siguiente">
          {terminado
            ? modo === 'amrap' && vueltas > 0 && (vueltas === 1 ? 'ronda' : 'rondas')
            : siguiente && `Sigue: ${siguiente.titulo}${siguiente.dura === Infinity ? '' : ` ${reloj(siguiente.dura / 1000)}`}`}
        </p>
      </div>

      {total !== Infinity && !terminado && (
        <div className="avance"><i style={{ transform: `scaleX(${Math.min(1, c.t / total)})` }} /></div>
      )}
      {!encendida && !terminado && (
        <p className="nota">Tu celular no deja mantener la pantalla prendida. Ponele más tiempo al bloqueo automático en Ajustes.</p>
      )}

      <footer>
        {c.estado === 'corriendo' && (
          <>
            {modo === 'amrap' && trabajando && (
              <button className="secundario" onClick={() => setVueltas(vueltas + 1)}>Sumar ronda · {vueltas}</button>
            )}
            {modo === 'fortime' && trabajando && <button className="principal gigante" onClick={c.terminar}>Terminé</button>}
            <button className={modo === 'fortime' ? 'secundario' : 'principal gigante'} onClick={c.pausar}>Pausar</button>
          </>
        )}
        {c.estado === 'pausado' && (
          <button className="principal gigante" onClick={c.seguir}>Seguir</button>
        )}
        {c.estado !== 'corriendo' && (
          <>
            <button
              className={terminado ? 'principal gigante' : 'secundario'}
              onClick={() => {
                setVueltas(0);
                c.reiniciar();
              }}
            >
              {terminado ? 'Repetir' : 'Reiniciar'}
            </button>
            <button className="secundario" onClick={salir}>Salir</button>
          </>
        )}
      </footer>
    </main>
  );
}

/** Cada cifra ocupa siempre el mismo ancho, así los números no bailan. */
const Numeros = ({ texto }: { texto: string }) => (
  <div className="numeros" role="timer" aria-label={texto} style={{ '--cifras': texto.replace(':', '').length, '--puntos': texto.includes(':') ? 1 : 0 } as CSSProperties}>
    {[...texto].map((c, i) => <span key={texto.length - i} className={c === ':' ? 'puntos' : undefined}>{c}</span>)}
  </div>
);

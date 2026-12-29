import { useState } from 'react';
import { Link } from 'react-router';
import { Flecha } from '../compartido/Calendario';
import { MODOS } from './modos';
import { activarSonido, conviveConMusica, convivirConMusica, eligeMusica, programar } from './sonido';

export function Timers() {
  const [musica, setMusica] = useState(conviveConMusica);
  return (
    <>
      <header className="titulo"><h1>Timers</h1></header>
      <ul className="lista">
        {Object.entries(MODOS).map(([modo, { nombre, detalle }]) => (
          <li key={modo}>
            <Link to={`/timers/${modo}`}>
              <span><strong className="grande">{nombre}</strong><small>{detalle}</small></span>
              <Flecha hacia="derecha" />
            </Link>
          </li>
        ))}
      </ul>
      <button
        className="secundario"
        onClick={() => {
          activarSonido();
          programar('cuenta', 0.05);
          programar('trabajo', 0.6);
        }}
      >
        Probar sonido
      </button>
      {eligeMusica && (
        <label className="interruptor">
          <span>
            <strong>Dejar mi música sonando</strong>
            <small>{musica ? 'El timer no suena si el iPhone está en silencio.' : 'El timer suena siempre y pausa la música.'}</small>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={musica}
            onChange={(e) => {
              setMusica(e.target.checked);
              convivirConMusica(e.target.checked);
            }}
          />
        </label>
      )}
    </>
  );
}

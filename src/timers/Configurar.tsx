import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { Volver } from '../compartido/Volver';
import { esModo, guardarConfig, leerConfig, MODOS, mover, type Campo } from './modos';
import { armarFases, duracionTotal, reloj, type Config, type Modo } from './motor';
import { activarSonido } from './sonido';

export function Configurar() {
  const { modo } = useParams();
  return esModo(modo) ? <Formulario key={modo} modo={modo} /> : <Navigate to="/timers" replace />;
}

function Formulario({ modo }: { modo: Modo }) {
  const irA = useNavigate();
  const [config, setConfig] = useState<Config>(() => leerConfig(modo));
  const { nombre, detalle, campos } = MODOS[modo];
  const total = duracionTotal(armarFases(modo, { ...config, preparacion: 0 }));

  return (
    <>
      <Volver a="/timers" texto="Timers" />
      <header className="titulo">
        <h1>{nombre}</h1>
        <p>{detalle}{campos.length > 2 && ` · ${reloj(total / 1000)} en total`}</p>
      </header>
      <div className="campos">
        {campos.map((campo) => (
          <Contador
            key={campo.clave}
            campo={campo}
            valor={config[campo.clave]}
            alMover={(sentido) => setConfig((c) => ({ ...c, [campo.clave]: mover(campo, c[campo.clave], sentido) }))}
          />
        ))}
      </div>
      <button
        className="principal gigante"
        onClick={() => {
          activarSonido();
          guardarConfig(modo, config);
          irA('correr');
        }}
      >
        Empezar
      </button>
    </>
  );
}

function Contador({ campo, valor, alMover }: { campo: Campo; valor: number; alMover: (sentido: 1 | -1) => void }) {
  const texto = valor === 0 && campo.cero ? campo.cero : campo.tipo === 'tiempo' ? reloj(valor) : String(valor);
  return (
    <div className="contador" role="group" aria-label={campo.texto}>
      <span className="etiqueta">{campo.texto}</span>
      <BotonRepetido nombre={`Menos ${campo.texto}`} deshabilitado={valor <= campo.min} hacer={() => alMover(-1)}>−</BotonRepetido>
      <output className={texto.length > 6 ? 'largo' : undefined}>{texto}</output>
      <BotonRepetido nombre={`Más ${campo.texto}`} deshabilitado={valor >= campo.max} hacer={() => alMover(1)}>+</BotonRepetido>
    </div>
  );
}

/** Un toque suma de a uno; si se deja apretado, sigue sumando. */
function BotonRepetido(p: { nombre: string; deshabilitado: boolean; hacer: () => void; children: string }) {
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const repitio = useRef(false);
  const soltar = () => clearTimeout(espera.current);
  useEffect(() => soltar, []);

  function repetir(demora: number) {
    espera.current = setTimeout(() => {
      repitio.current = true;
      p.hacer();
      repetir(90);
    }, demora);
  }
  return (
    <button
      aria-label={p.nombre}
      disabled={p.deshabilitado}
      onPointerDown={() => {
        soltar();
        repitio.current = false;
        repetir(450);
      }}
      onPointerUp={soltar}
      onPointerLeave={soltar}
      onPointerCancel={soltar}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (!repitio.current) p.hacer();
        repitio.current = false;
      }}
    >
      {p.children}
    </button>
  );
}

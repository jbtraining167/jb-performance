import { useState } from 'react';
import { Calendario } from '../compartido/Calendario';
import { fechaLarga, hoy, lunesDe } from '../compartido/fechas';
import { Cargando, Reintentar } from '../compartido/Reintentar';
import { useSesion } from '../compartido/Sesion';
import { useSesiones } from '../compartido/useSesiones';
import { RegistrarSesion } from './RegistrarSesion';

export function Asistencia() {
  const { perfil } = useSesion();
  const { sesiones, error, recargar, mes, irAMes } = useSesiones(perfil!.id);
  const [dia, setDia] = useState<string | null>(null);

  const fechaHoy = hoy();
  const rpeHoy = sesiones?.get(fechaHoy);
  const lunes = lunesDe(fechaHoy);
  const estaSemana = [...(sesiones?.keys() ?? [])].filter((f) => f >= lunes).length;

  return (
    <>
      <header className="titulo">
        <h1>{perfil!.nombre.split(' ')[0]}</h1>
        <p className="fecha">{fechaLarga(fechaHoy)}</p>
      </header>

      {error ? <Reintentar mensaje={error} hacer={recargar} /> : !sesiones && <Cargando />}

      {sesiones && (
        <>
          {rpeHoy ? (
            <section className="hecho">
              <div>
                <h2>Hoy entrenaste</h2>
                <p>RPE {rpeHoy} · {estaSemana === 1 ? '1 sesión' : `${estaSemana} sesiones`} esta semana</p>
              </div>
              <button className="secundario" onClick={() => setDia(fechaHoy)}>Corregir</button>
            </section>
          ) : (
            <button className="principal gigante" onClick={() => setDia(fechaHoy)}>Entrené hoy</button>
          )}
          <Calendario mes={mes} alCambiarMes={irAMes} sesiones={sesiones} alTocarDia={setDia} />
          <p className="nota">Tocá un día para agregar o corregir una sesión.</p>
        </>
      )}

      {dia && (
        <RegistrarSesion
          fecha={dia}
          rpeActual={sesiones?.get(dia)}
          alCerrar={() => setDia(null)}
          alGuardar={async () => {
            await recargar();
            setDia(null);
          }}
        />
      )}
    </>
  );
}

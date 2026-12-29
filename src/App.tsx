import type { ReactNode } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router';
import { Asistencia } from './asistencia/Asistencia';
import { Ficha } from './atletas/Ficha';
import { Formulario } from './atletas/Formulario';
import { ListaAtletas } from './atletas/ListaAtletas';
import { Logo } from './compartido/Logo';
import { useSesion } from './compartido/Sesion';
import { Ingreso } from './ingreso/Ingreso';
import { Configurar } from './timers/Configurar';
import { Correr } from './timers/Correr';
import { Timers } from './timers/Timers';
import { Subir } from './videos/Subir';
import { useNovedades } from './videos/useNovedades';
import { Videos } from './videos/Videos';
import { VerVideo } from './videos/VerVideo';

const TIMERS = { a: '/timers', texto: 'Timers', icono: <path d="M12 21a8 8 0 100-16 8 8 0 000 16zM12 9v4l2.5 2M9.5 2h5M12 2v3" /> };
const VIDEOS = { a: '/videos', texto: 'Videos', icono: <path d="M3 6h12v12H3zM15 11l6-4v10l-6-4z" /> };

// Para sumar una sección en las próximas etapas: una entrada en el menú y su ruta.
const MENU = {
  atleta: [
    { a: '/', texto: 'Asistencia', icono: <path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8.5 15l2.5 2.5 4.5-4.5" /> },
    VIDEOS,
    TIMERS,
  ],
  admin: [
    { a: '/', texto: 'Atletas', icono: <path d="M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-7 7-7s7 3 7 7M16 3.5a4 4 0 010 7M18 14.5c2.5 1 4 3.5 4 6.5" /> },
    VIDEOS,
    TIMERS,
  ],
};

function Marco({ children }: { children: ReactNode }) {
  const { perfil, salir } = useSesion();
  const novedades = useNovedades(perfil!.rol);
  return (
    <>
      <header className="barra">
        <Logo />
        <button className="enlace" onClick={salir}>Cerrar sesión</button>
      </header>
      <main>{children}</main>
      <nav className="menu">
        {MENU[perfil!.rol].map(({ a, texto, icono }) => (
          <NavLink key={a} to={a} end={a === '/'}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">{icono}</svg>
            {texto}
            {a === VIDEOS.a && novedades > 0 && <b className="novedades" aria-label={`${novedades} sin ver`}>{novedades}</b>}
          </NavLink>
        ))}
      </nav>
    </>
  );
}

export function App() {
  const { perfil, cargando } = useSesion();
  const { pathname } = useLocation();

  if (!perfil) return cargando ? <div className="portada"><Logo /></div> : <Ingreso />;

  // El timer en marcha ocupa toda la pantalla, sin menú.
  if (pathname.endsWith('/correr')) {
    return <Routes><Route path="/timers/:modo/correr" element={<Correr />} /></Routes>;
  }

  return (
    <Marco>
      <Routes>
        {perfil.rol === 'admin' ? (
          <>
            <Route index element={<ListaAtletas />} />
            <Route path="/atletas/nuevo" element={<Formulario />} />
            <Route path="/atletas/:id" element={<Ficha />} />
            <Route path="/atletas/:id/editar" element={<Formulario />} />
          </>
        ) : (
          <>
            <Route index element={<Asistencia />} />
            <Route path="/videos/subir" element={<Subir />} />
          </>
        )}
        <Route path="/videos" element={<Videos />} />
        <Route path="/videos/:id" element={<VerVideo />} />
        <Route path="/timers" element={<Timers />} />
        <Route path="/timers/:modo" element={<Configurar />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Marco>
  );
}

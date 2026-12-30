import type { ReactNode } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router';
import { Asistencia } from './asistencia/Asistencia';
import { Ficha } from './atletas/Ficha';
import { Formulario } from './atletas/Formulario';
import { ListaAtletas } from './atletas/ListaAtletas';
import { Comunidad } from './comunidad/Comunidad';
import { Integrante } from './comunidad/Integrante';
import { Integrantes } from './comunidad/Integrantes';
import { Publicar } from './comunidad/Publicar';
import { useSinLeer } from './comunidad/useSinLeer';
import { VerPublicacion } from './comunidad/VerPublicacion';
import { Logo } from './compartido/Logo';
import { useSesion } from './compartido/Sesion';
import { Ingreso } from './ingreso/Ingreso';
import { Perfil } from './perfil/Perfil';
import { Configurar } from './timers/Configurar';
import { Correr } from './timers/Correr';
import { Timers } from './timers/Timers';
import { Subir } from './videos/Subir';
import { useNovedades } from './videos/useNovedades';
import { Videos } from './videos/Videos';
import { VerVideo } from './videos/VerVideo';

const TIMERS = { a: '/timers', texto: 'Timers', icono: <path d="M12 21a8 8 0 100-16 8 8 0 000 16zM12 9v4l2.5 2M9.5 2h5M12 2v3" /> };
const VIDEOS = { a: '/videos', texto: 'Videos', icono: <path d="M3 6h12v12H3zM15 11l6-4v10l-6-4z" /> };
const COMUNIDAD = { a: '/comunidad', texto: 'Comunidad', icono: <path d="M3 4h18v13H11l-5 4v-4H3zM8 9h8M8 12.5h5" /> };

// Para sumar una sección en las próximas etapas: una entrada en el menú y su ruta.
const MENU = {
  atleta: [
    { a: '/', texto: 'Asistencia', icono: <path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8.5 15l2.5 2.5 4.5-4.5" /> },
    VIDEOS,
    COMUNIDAD,
    TIMERS,
  ],
  admin: [
    { a: '/', texto: 'Atletas', icono: <path d="M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-7 7-7s7 3 7 7M16 3.5a4 4 0 010 7M18 14.5c2.5 1 4 3.5 4 6.5" /> },
    VIDEOS,
    COMUNIDAD,
    TIMERS,
  ],
};

function Marco({ children }: { children: ReactNode }) {
  const { id, rol } = useSesion().perfil!;
  const novedades: Record<string, number> = { [VIDEOS.a]: useNovedades(rol), [COMUNIDAD.a]: useSinLeer(id) };
  return (
    <>
      <header className="barra">
        <Logo />
        <NavLink className="mi-perfil" to="/perfil">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 12a4.5 4.5 0 100-9 4.5 4.5 0 000 9zM3.5 21c.5-4 4-6.5 8.5-6.5s8 2.5 8.5 6.5" /></svg>
          Perfil
        </NavLink>
      </header>
      <main>{children}</main>
      <nav className="menu">
        {MENU[rol].map(({ a, texto, icono }) => (
          <NavLink key={a} to={a} end={a === '/'}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">{icono}</svg>
            {texto}
            {novedades[a] > 0 && <b className="novedades" aria-label={`${novedades[a]} sin ver`}>{novedades[a] > 9 ? '9+' : novedades[a]}</b>}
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
        <Route path="/comunidad" element={<Comunidad />} />
        <Route path="/comunidad/publicar" element={<Publicar />} />
        <Route path="/comunidad/integrantes" element={<Integrantes />} />
        <Route path="/comunidad/integrantes/:id" element={<Integrante />} />
        <Route path="/comunidad/:id" element={<VerPublicacion />} />
        <Route path="/perfil" element={<Perfil />} />
        <Route path="/timers" element={<Timers />} />
        <Route path="/timers/:modo" element={<Configurar />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Marco>
  );
}

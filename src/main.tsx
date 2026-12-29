import '@fontsource/bebas-neue/400.css';
import '@fontsource-variable/inter/wght.css';
import './estilos.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { mantenerActualizada } from './actualizar';
import { App } from './App';
import { ProveedorSesion } from './compartido/Sesion';
import { configurado } from './compartido/supabase';

mantenerActualizada();

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    {configurado ? (
      <BrowserRouter>
        <ProveedorSesion>
          <App />
        </ProveedorSesion>
      </BrowserRouter>
    ) : (
      <p className="estado">Falta conectar la base de datos: es el paso 3 de la guía (README.md).</p>
    )}
  </StrictMode>,
);

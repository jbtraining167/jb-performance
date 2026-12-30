import { createContext, use, useCallback, useEffect, useState, type ReactNode } from 'react';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { SIN_CONEXION, supabase } from './supabase';

export type Perfil = { id: string; rol: 'admin' | 'atleta'; nombre: string };

type Contexto = {
  perfil: Perfil | null;
  cargando: boolean;
  aviso: string;
  entrar: (email: string, clave: string) => Promise<string | null>;
  salir: () => void;
};

const ContextoSesion = createContext<Contexto | null>(null);
export const useSesion = () => use(ContextoSesion)!;

// El perfil se recuerda en el celular para que los timers funcionen sin señal.
// Es solo para dibujar la pantalla: los datos los protege la base.
const GUARDADO = 'jb.perfil';
const recordado = (): Perfil | null => JSON.parse(localStorage.getItem(GUARDADO) ?? 'null');

const DESACTIVADA = 'Tu cuenta está desactivada. Hablá con JB.';

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [perfil, setPerfil] = useState(recordado);
  const [cargando, setCargando] = useState(perfil === null);
  const [aviso, setAviso] = useState('');

  const olvidar = useCallback(() => {
    localStorage.removeItem(GUARDADO);
    void globalThis.caches?.delete('fotos'); // las fotos de la comunidad no quedan en un celular sin sesión
    setPerfil(null);
    setCargando(false);
  }, []);

  const cargarPerfil = useCallback(async (id: string) => {
    const { data, error } = await supabase
      .from('perfiles').select('id, rol, nombre, activo').eq('id', id).maybeSingle();
    if (error) {
      // Sin señal se sigue con el perfil recordado, si es de la misma persona.
      if (recordado()?.id !== id) setAviso(SIN_CONEXION);
    } else if (!data?.activo) {
      setAviso(DESACTIVADA);
      await supabase.auth.signOut({ scope: 'local' });
    } else {
      const nuevo: Perfil = { id: data.id, rol: data.rol, nombre: data.nombre };
      localStorage.setItem(GUARDADO, JSON.stringify(nuevo));
      setPerfil(nuevo);
      setAviso('');
    }
    setCargando(false);
  }, []);

  useEffect(() => {
    // Con la sesión vencida y sin señal no hay que echar a nadie: solo si realmente no hay sesión.
    async function comprobar() {
      const { data, error } = await supabase.auth.getSession();
      if (!data.session && !isAuthRetryableFetchError(error)) olvidar();
    }
    const { data } = supabase.auth.onAuthStateChange((evento, sesion) => {
      // Dentro de este aviso no se puede volver a llamar a Supabase: se hace apenas termina.
      if (evento === 'SIGNED_OUT') olvidar();
      else if (sesion && evento !== 'TOKEN_REFRESHED') setTimeout(() => void cargarPerfil(sesion.user.id));
      else if (!sesion) setTimeout(() => void comprobar());
    });
    return () => data.subscription.unsubscribe();
  }, [cargarPerfil, olvidar]);

  const entrar = useCallback(async (email: string, clave: string) => {
    setAviso('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: clave });
    if (!error) return null;
    if (isAuthRetryableFetchError(error)) return SIN_CONEXION;
    if (error.code === 'invalid_credentials') return 'El email o la contraseña no coinciden.';
    if (error.code === 'user_banned') return DESACTIVADA;
    if (error.code === 'over_request_rate_limit') return 'Demasiados intentos. Esperá unos minutos.';
    return 'No se pudo entrar. Probá de nuevo en un rato.';
  }, []);

  const salir = useCallback(() => void supabase.auth.signOut({ scope: 'local' }), []);

  return <ContextoSesion value={{ perfil, cargando, aviso, entrar, salir }}>{children}</ContextoSesion>;
}

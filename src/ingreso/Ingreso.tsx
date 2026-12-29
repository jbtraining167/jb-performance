import { useState, type FormEvent } from 'react';
import { Logo } from '../compartido/Logo';
import { useSesion } from '../compartido/Sesion';
import { Instalar } from './Instalar';

export function Ingreso() {
  const { entrar, aviso } = useSesion();
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [verClave, setVerClave] = useState(false);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    setOcupado(true);
    setError((await entrar(String(datos.get('email')), String(datos.get('clave')))) ?? '');
    setOcupado(false);
  }

  return (
    <main className="ingreso">
      <div className="marca">
        <Logo />
        <h1>JB Performance System</h1>
        <p>Del Gimnasio al Campo</p>
      </div>
      <Instalar />
      <form onSubmit={enviar}>
        <label>
          Email
          <input name="email" type="email" autoComplete="username" autoCapitalize="none" required />
        </label>
        <label>
          Contraseña
          <span className="con-boton">
            <input name="clave" type={verClave ? 'text' : 'password'} autoComplete="current-password" autoCapitalize="none" required />
            <button type="button" className="enlace" onClick={() => setVerClave(!verClave)}>{verClave ? 'Ocultar' : 'Ver'}</button>
          </span>
        </label>
        {(error || aviso) && <p className="error" role="alert">{error || aviso}</p>}
        <button className="principal" disabled={ocupado}>{ocupado ? 'Entrando' : 'Entrar'}</button>
        <p className="nota">¿No tenés cuenta o te olvidaste la contraseña? Pedísela a JB.</p>
      </form>
    </main>
  );
}

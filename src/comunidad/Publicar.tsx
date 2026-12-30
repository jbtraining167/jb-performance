import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useSesion } from '../compartido/Sesion';
import { Volver } from '../compartido/Volver';
import { fijar, publicar } from './datos';
import { ElegirFoto } from './ElegirFoto';
import { subirFoto } from './fotos';

type Elegida = { foto: Blob; vista: string };

export function Publicar() {
  const irA = useNavigate();
  const { id: yo, rol } = useSesion().perfil!;
  const [id, setId] = useState(() => crypto.randomUUID()); // el mismo en cada reintento, para no publicar dos veces
  const [elegida, setElegida] = useState<Elegida | null>(null);
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => () => void (elegida && URL.revokeObjectURL(elegida.vista)), [elegida]);

  function cambiarFoto(foto: Blob | null) {
    setId(crypto.randomUUID()); // la foto lleva el mismo nombre que la publicación
    setElegida(foto && { foto, vista: URL.createObjectURL(foto) });
  }

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fija = new FormData(e.currentTarget).has('fija');
    setOcupado(true);
    setError('');
    const fallo =
      (elegida && (await subirFoto(yo, id, elegida.foto))) ||
      (await publicar({ id, texto: texto.trim(), con_foto: elegida !== null })) ||
      (fija && (await fijar(id, true)));
    if (!fallo) return irA('/comunidad', { replace: true });
    setError(fallo);
    setOcupado(false);
  }

  return (
    <>
      <Volver a="/comunidad" texto="Comunidad" />
      <header className="titulo"><h1>Publicar</h1></header>
      <form onSubmit={enviar}>
        <label>
          ¿Qué querés contar?
          <textarea rows={5} maxLength={2000} value={texto} onChange={(e) => setTexto(e.target.value)} />
        </label>
        {elegida && <img className="foto" src={elegida.vista} alt="La foto que elegiste" />}
        <div className="dos">
          <ElegirFoto lado={1280} alElegir={cambiarFoto}>{elegida ? 'Cambiar foto' : 'Agregar foto'}</ElegirFoto>
          {elegida && <button type="button" className="secundario" onClick={() => cambiarFoto(null)}>Quitar foto</button>}
        </div>
        {rol === 'admin' && (
          <label className="interruptor">
            <span>Dejar fija arriba<small>Para avisos importantes.</small></span>
            <input type="checkbox" name="fija" />
          </label>
        )}
        <p className="nota">La ven todos los que tienen cuenta en la app.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="principal" disabled={ocupado || (!texto.trim() && !elegida)}>{ocupado ? 'Publicando' : 'Publicar'}</button>
      </form>
    </>
  );
}

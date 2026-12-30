import { direccionFoto, rutaFoto } from './fotos';

// crossOrigin permite guardar la foto en el celular (ver "fotos" en vite.config.ts).
export function Foto({ autor, id, texto }: { autor: string; id: string; texto: string }) {
  const url = direccionFoto(rutaFoto(autor, id));
  return url ? <img className="foto" src={url} alt={texto} loading="lazy" crossOrigin="anonymous" /> : null;
}

const iniciales = (nombre: string) => nombre.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

/** La foto de perfil o, si no tiene, sus iniciales. */
export function Avatar({ de, grande }: { de: { id: string; nombre: string; foto: string | null }; grande?: boolean }) {
  const url = de.foto && direccionFoto(rutaFoto(de.id, de.foto));
  return (
    <span className={`avatar${grande ? ' grande' : ''}`} aria-hidden="true">
      {url ? <img src={url} alt="" crossOrigin="anonymous" /> : iniciales(de.nombre)}
    </span>
  );
}

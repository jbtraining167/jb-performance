import { useState, type ReactNode } from 'react';
import { achicarFoto } from './fotos';

type Props = { lado: number; cuadrada?: boolean; ocupado?: boolean; alElegir: (foto: Blob) => void; children: ReactNode };

/** Botón que abre las fotos o la cámara y entrega la foto ya achicada. */
export function ElegirFoto({ lado, cuadrada, ocupado, alElegir, children }: Props) {
  const [error, setError] = useState('');
  async function elegir(archivo: File) {
    setError('');
    const foto = await achicarFoto(archivo, lado, cuadrada).catch(() => null);
    if (foto) alElegir(foto);
    else setError('No pudimos abrir esa foto. Probá con otra.');
  }
  return (
    <div className="grupo">
      <label className="secundario">
        {children}
        <input
          type="file"
          accept="image/*"
          disabled={ocupado}
          onChange={(e) => {
            const archivo = e.target.files?.[0];
            e.target.value = ''; // permite volver a elegir la misma
            if (archivo) void elegir(archivo);
          }}
        />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

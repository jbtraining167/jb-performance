import { useEffect, useRef, type ReactNode } from 'react';

/** Panel que sube desde abajo. Se cierra tocando afuera, con "Cerrar" o con el botón atrás. */
export function Hoja({ titulo, alCerrar, children }: { titulo: string; alCerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialogo = ref.current!;
    dialogo.showModal();
    return () => dialogo.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="hoja"
      aria-labelledby="hoja-titulo"
      onCancel={(e) => {
        e.preventDefault();
        alCerrar();
      }}
      onClick={(e) => e.target === ref.current && alCerrar()}
    >
      <div className="hoja-interior">
        <header>
          <h2 id="hoja-titulo">{titulo}</h2>
          <button className="enlace" onClick={alCerrar}>Cerrar</button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

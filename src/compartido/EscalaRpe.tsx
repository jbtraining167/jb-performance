type Props = { opciones: { nombre: string; detalle: string }[]; valor?: number; alElegir: (rpe: number) => void };

/** Los diez botones del RPE y, abajo, qué significa el elegido. */
export function EscalaRpe({ opciones, valor, alElegir }: Props) {
  const elegida = valor && opciones[valor - 1];
  return (
    <>
      <div className="escala" role="radiogroup" aria-label="RPE">
        {opciones.map(({ nombre }, i) => (
          <button key={i} type="button" role="radio" aria-checked={valor === i + 1} aria-label={`${i + 1}, ${nombre}`} onClick={() => alElegir(i + 1)}>
            {i + 1}
          </button>
        ))}
      </div>
      <p className="detalle-rpe" aria-live="polite">
        {elegida ? <><strong>{elegida.nombre}.</strong> {elegida.detalle}</> : 'Tocá un número.'}
      </p>
    </>
  );
}

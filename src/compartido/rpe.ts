export const EXPLICACION_RPE = 'Cuánto te costó la sesión entera, de 1 (muy suave) a 10 (lo máximo que podés dar).';

export const RPE: { nombre: string; detalle: string }[] = [
  { nombre: 'Muy suave', detalle: 'Movilidad o regenerativo. Casi sin esfuerzo.' },
  { nombre: 'Suave', detalle: 'Podrías seguir mucho rato y hablar sin problema.' },
  { nombre: 'Liviana', detalle: 'Entraste en calor y terminaste con energía.' },
  { nombre: 'Moderada', detalle: 'Se siente el trabajo, pero lo manejás bien.' },
  { nombre: 'Algo exigente', detalle: 'Respiración agitada, todavía con margen.' },
  { nombre: 'Exigente', detalle: 'Te costó, pero podías hacer bastante más.' },
  { nombre: 'Dura', detalle: 'Terminaste con cansancio. Te quedaba algo de resto.' },
  { nombre: 'Muy dura', detalle: 'Tuviste que esforzarte para completarla.' },
  { nombre: 'Casi máxima', detalle: 'Te quedaba muy poco para dar.' },
  { nombre: 'Máxima', detalle: 'Diste todo. No podías hacer nada más.' },
];

/** Intensidad del verde en el calendario: cuanto más dura la sesión, más brillante. */
export const nivelRpe = (rpe: number) => (rpe <= 3 ? 'rpe-1' : rpe <= 6 ? 'rpe-2' : rpe <= 8 ? 'rpe-3' : 'rpe-4');

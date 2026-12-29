// Fechas como texto "2026-12-29", siempre en hora de Argentina.
// Así un registro hecho a las 23:30 queda en el día correcto.

const enArgentina = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
export const hoy = () => enArgentina.format(new Date());

const aUtc = (fecha: string) => new Date(`${fecha}T00:00:00Z`);
const aTexto = (d: Date) => d.toISOString().slice(0, 10);
const formato = (opciones: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', ...opciones });
  return (fecha: string) => f.format(aUtc(fecha));
};

export const sumarDias = (fecha: string, dias: number) => {
  const d = aUtc(fecha);
  d.setUTCDate(d.getUTCDate() + dias);
  return aTexto(d);
};

/** Un mes se representa con su primer día. */
export const mesDe = (fecha: string) => `${fecha.slice(0, 7)}-01`;
export const sumarMeses = (mes: string, meses: number) => {
  const d = aUtc(mes);
  d.setUTCMonth(d.getUTCMonth() + meses);
  return aTexto(d);
};

/** 0 = lunes … 6 = domingo */
const diaDeSemana = (fecha: string) => (aUtc(fecha).getUTCDay() + 6) % 7;
export const lunesDe = (fecha: string) => sumarDias(fecha, -diaDeSemana(fecha));

/** Los días del mes, precedidos por los huecos hasta el lunes. */
export function cuadricula(mes: string): (string | null)[] {
  const cantidad = Number(sumarDias(sumarMeses(mes, 1), -1).slice(8));
  return [
    ...Array<null>(diaDeSemana(mes)).fill(null),
    ...Array.from({ length: cantidad }, (_, i) => sumarDias(mes, i)),
  ];
}

export const diasEntre = (desde: string, hasta: string) =>
  Math.round((aUtc(hasta).getTime() - aUtc(desde).getTime()) / 86_400_000);

export const fechaLarga = formato({ weekday: 'long', day: 'numeric', month: 'long' });
export const fechaCorta = formato({ day: 'numeric', month: 'numeric' });
export const nombreMes = formato({ month: 'long', year: 'numeric' });

export function haceCuanto(fecha: string) {
  const dias = diasEntre(fecha, hoy());
  return dias <= 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`;
}

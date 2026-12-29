import { hoy } from '../compartido/fechas';
import { mensajeDeError, supabase } from '../compartido/supabase';
import type { Atleta } from './datos';

const PAGINA = 1000; // lo máximo que devuelve Supabase por pedido

type Fila = { atleta_id: string; fecha: string; rpe: number };

/** Planilla con una fila por sesión. Separada con ";" para que Excel en español la abra bien. */
export function armarPlanilla(atletas: Atleta[], sesiones: Fila[]) {
  const celda = (v: string | number | null) => {
    let t = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`; // que Excel no lo tome como fórmula
    return /[";\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
  };
  const filas = atletas.flatMap((a) => {
    const datos = [a.nombre, a.email, a.deporte, a.activo ? 'Activo' : 'Desactivado'];
    const propias = sesiones.filter((s) => s.atleta_id === a.id);
    return propias.length ? propias.map((s) => [...datos, s.fecha, s.rpe]) : [[...datos, null, null]];
  });
  return [['Atleta', 'Email', 'Deporte', 'Estado', 'Fecha', 'RPE'], ...filas].map((f) => f.map(celda).join(';')).join('\r\n');
}

/** Copia de seguridad: el plan gratuito de Supabase no hace copias solo. Devuelve un error o nada. */
export async function descargarDatos(atletas: Atleta[]): Promise<string | undefined> {
  const sesiones: Fila[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await supabase
      .from('sesiones').select('atleta_id, fecha, rpe').order('fecha').order('id').range(desde, desde + PAGINA - 1);
    if (error) return mensajeDeError(error);
    sesiones.push(...data);
    if (data.length < PAGINA) break;
  }

  // La marca inicial (BOM) le avisa a Excel que hay acentos.
  const archivo = new File(['\uFEFF', armarPlanilla(atletas, sesiones)], `jb-training-${hoy()}.csv`, { type: 'text/csv' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [archivo] })) {
    // En el celular se abre el menú para mandarlo por WhatsApp, mail o guardarlo.
    try {
      await navigator.share({ files: [archivo] });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return; // canceló: no es un error
    }
  }
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(archivo);
  enlace.download = archivo.name;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 10_000);
}

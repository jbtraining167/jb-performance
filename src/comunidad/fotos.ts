import { SIN_CONEXION, supabase } from '../compartido/supabase';

const deposito = () => supabase.storage.from('fotos');
export const rutaFoto = (autor: string, id: string) => `${autor}/${id}.jpg`;

/**
 * Achica la foto en el celular antes de subirla. Al volver a dibujarla se pierden
 * los datos que trae escondidos, como el lugar donde se sacó.
 */
export async function achicarFoto(archivo: File, lado: number, cuadrada = false): Promise<Blob> {
  const origen = URL.createObjectURL(archivo);
  try {
    const imagen = new Image();
    imagen.src = origen;
    await imagen.decode();
    const { naturalWidth: ancho, naturalHeight: alto } = imagen;
    const corta = Math.min(ancho, alto);
    const [w, h] = cuadrada ? [corta, corta] : [ancho, alto];
    const escala = Math.min(1, lado / Math.max(w, h));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(w * escala);
    lienzo.height = Math.round(h * escala);
    const pincel = lienzo.getContext('2d')!;
    pincel.fillStyle = '#fff'; // fondo para las imágenes transparentes
    pincel.fillRect(0, 0, lienzo.width, lienzo.height);
    pincel.drawImage(imagen, (ancho - w) / 2, (alto - h) / 2, w, h, 0, 0, lienzo.width, lienzo.height);
    return await new Promise((listo, fallo) => lienzo.toBlob((b) => (b ? listo(b) : fallo(new Error())), 'image/jpeg', 0.78));
  } finally {
    URL.revokeObjectURL(origen);
  }
}

/** Se puede reintentar: si ya había subido, sigue de largo. Devuelve un error o nada. */
export async function subirFoto(autor: string, id: string, foto: Blob): Promise<string | undefined> {
  if (!navigator.onLine) return SIN_CONEXION;
  // El nombre de una foto no se repite nunca: el celular la puede guardar un año.
  const { error } = await deposito().upload(rutaFoto(autor, id), foto, { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (!error || /exists|duplicate/i.test(error.message)) return;
  return 'status' in error && error.status ? 'No se pudo guardar la foto. Puede que no quede lugar: avisale a JB.' : SIN_CONEXION;
}

/** Si falla no es grave: las fotos sueltas se limpian solas. */
export const borrarFoto = (autor: string, id: string) => deposito().remove([rutaFoto(autor, id)]);

/** Borra las fotos que ya no usa nadie. La corre la app del administrador al abrirse. */
export async function limpiarFotos() {
  const { data } = await supabase.from('fotos_sueltas').select('archivo').limit(500);
  if (data?.length) await deposito().remove(data.map((f) => f.archivo));
}

// Las fotos son privadas: para mostrarlas se pide una dirección que vence en una hora.
const direcciones = new Map<string, { url: string; hasta: number }>();
export const direccionFoto = (ruta: string) => direcciones.get(ruta)?.url;

/** Pide de una sola vez las direcciones que falten. Va antes de dibujar la pantalla. */
export async function prepararFotos(rutas: (string | false | null)[]) {
  const faltan = [...new Set(rutas)].filter((r): r is string => Boolean(r) && (direcciones.get(r as string)?.hasta ?? 0) < Date.now());
  if (faltan.length === 0) return;
  const { data } = await deposito().createSignedUrls(faltan, 3600);
  for (const f of data ?? []) {
    if (f.path && f.signedUrl) direcciones.set(f.path, { url: f.signedUrl, hasta: Date.now() + 50 * 60_000 });
  }
}

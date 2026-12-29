import { reloj } from '../timers/motor';

/** Un problema con el video, con el mensaje listo para mostrar. */
export class ErrorVideo extends Error {}

const DURACION_MAXIMA = 60;
const LADO_CORTO = 720;
const BITS_POR_SEGUNDO = 1_500_000; // unos 6 MB cada 30 segundos

const NO_PUEDE = 'Este celular no puede preparar el video. Actualizá el sistema y abrí la app con Safari o Chrome.';
const NO_SE_LEE = 'No pudimos leer ese video. Probá con otro, o grabalo desde acá.';

/** Achica el video en el celular, antes de subirlo. Le saca el sonido y los datos ocultos, como la ubicación. */
export async function achicar(archivo: File, alAvanzar: (parte: number) => void, senal: AbortSignal): Promise<Blob> {
  if (typeof VideoEncoder === 'undefined') throw new ErrorVideo(NO_PUEDE);
  // Se carga recién acá porque pesa: el resto de la app no lo necesita.
  const {
    BlobSource, BufferTarget, Conversion, getFirstEncodableVideoCodec, Input, MATROSKA, MP4, Mp4OutputFormat, Output, QTFF, Quality, WEBM,
  } = await import('mediabunny');

  const entrada = new Input({ source: new BlobSource(archivo), formats: [MP4, QTFF, WEBM, MATROSKA] });
  const pista = await entrada.getPrimaryVideoTrack().catch(() => null);
  if (!pista) throw new ErrorVideo(NO_SE_LEE);

  const duracion = await entrada.computeDuration();
  if (duracion > DURACION_MAXIMA + 0.5) {
    throw new ErrorVideo(`El video dura ${reloj(duracion)} y el máximo es 1 minuto. Recortalo en la galería del celular y volvé a elegirlo.`);
  }

  const [ancho, alto] = await Promise.all([pista.getDisplayWidth(), pista.getDisplayHeight()]);
  const escala = Math.min(1, LADO_CORTO / Math.min(ancho, alto));
  const par = (n: number) => Math.round((n * escala) / 2) * 2; // los formatos de video piden medidas pares
  const medidas = { width: par(ancho), height: par(alto) };
  const quality = new Quality({ bitrate: BITS_POR_SEGUNDO });

  // H.264 se ve en cualquier celular. VP9 queda para los pocos equipos que no lo pueden generar.
  const codec = await getFirstEncodableVideoCodec(['avc', 'vp9'], { ...medidas, quality });
  if (!codec) throw new ErrorVideo(NO_PUEDE);

  const destino = new BufferTarget();
  const conversion = await Conversion.init({
    input: entrada,
    output: new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: destino }),
    tracks: 'primary',
    // Un cuadro completo por segundo, para que al corregir se pueda ir y venir sin demora.
    video: { ...medidas, fit: 'fill', codec, quality, frameRate: 30, keyFrameInterval: 1, allowTransformationMetadata: false },
    audio: { discard: true },
    tags: {},
  });
  if (!conversion.isValid) throw new ErrorVideo(NO_SE_LEE);

  conversion.onProgress = alAvanzar;
  senal.addEventListener('abort', () => void conversion.cancel());
  senal.throwIfAborted();
  await conversion.execute();
  return new Blob([destino.buffer!], { type: 'video/mp4' });
}

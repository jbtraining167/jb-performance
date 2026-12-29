// Comprueba contra una base Supabase de verdad que ningún atleta llega a los datos de otro.
// Los pedidos van directo a la API, salteando la app: es lo que haría alguien con malas intenciones.
import { beforeAll, describe, expect, test } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ADMIN, ANA, API, BRUNO, CLAVE_PUBLICA, cliente, entrar, preparar, sql } from './preparar.ts';

type Sesion = { c: SupabaseClient; id: string };
let admin: Sesion, ana: Sesion, bruno: Sesion;
const hoy = sql('select privado.hoy()');
const hace = (dias: number) => sql(`select privado.hoy() - ${dias}`);

const llamar = async (c: SupabaseClient, cuerpo: object) => {
  const { data, error } = await c.functions.invoke('atletas', { body: cuerpo });
  return error ? { estado: error.context.status as number, ...(await error.context.json()) } : { estado: 200, ...data };
};

beforeAll(async () => {
  admin = await preparar();
  [ana, bruno] = await Promise.all([entrar(ANA), entrar(BRUNO)]);
  for (const [quien, rpe] of [[ana, 7], [bruno, 4]] as const) {
    const { error } = await quien.c.from('sesiones').insert([{ fecha: hoy, rpe }, { fecha: hace(1), rpe }]);
    expect(error).toBeNull();
  }
}, 30_000);

describe('un atleta frente a los datos de otro', () => {
  test('Ana y Bruno ven solo sus propias sesiones', async () => {
    for (const [quien, rpe] of [[ana, 7], [bruno, 4]] as const) {
      const { data } = await quien.c.from('sesiones').select('*');
      expect(data).toHaveLength(2);
      expect(data!.every((s) => s.atleta_id === quien.id && s.rpe === rpe)).toBe(true);
    }
  });

  test('Ana pide las sesiones de Bruno por su identificador y no recibe nada', async () => {
    const { data } = await ana.c.from('sesiones').select('*').eq('atleta_id', bruno.id);
    expect(data).toEqual([]);
  });

  test('Ana no ve el perfil de Bruno ni el del administrador', async () => {
    const { data } = await ana.c.from('perfiles').select('nombre');
    expect(data).toEqual([{ nombre: ANA.nombre }]);
  });

  test('Ana no ve a Bruno en el resumen del administrador', async () => {
    const { data } = await ana.c.from('resumen_atletas').select('nombre');
    expect(data).toEqual([{ nombre: ANA.nombre }]);
  });

  test('Ana no puede registrar una sesión a nombre de Bruno', async () => {
    const { error } = await ana.c.from('sesiones').insert({ atleta_id: bruno.id, fecha: hace(5), rpe: 10 });
    expect(error?.code).toBe('42501');
  });

  test('Ana no puede cambiar ni borrar las sesiones de Bruno', async () => {
    const cambio = await ana.c.from('sesiones').update({ rpe: 10 }).eq('atleta_id', bruno.id).select();
    const borrado = await ana.c.from('sesiones').delete().eq('atleta_id', bruno.id).select();
    expect(cambio.data).toEqual([]);
    expect(borrado.data).toEqual([]);
    const { data } = await bruno.c.from('sesiones').select('rpe');
    expect(data).toEqual([{ rpe: 4 }, { rpe: 4 }]);
  });

  test('Ana no puede pasarle una sesión suya a Bruno', async () => {
    const { error } = await ana.c.from('sesiones').update({ atleta_id: bruno.id }).eq('fecha', hoy);
    expect(error?.code).toBe('42501');
  });

  test('Ana no puede hacerse administradora ni cambiar perfiles', async () => {
    for (const cambio of [{ rol: 'admin' }, { nombre: 'Otra' }, { activo: false }]) {
      const { error } = await ana.c.from('perfiles').update(cambio).eq('id', ana.id);
      expect(error?.code).toBe('42501');
    }
    const { error } = await ana.c.from('perfiles').insert({ id: ana.id, nombre: 'X', email: 'x@x.com', rol: 'admin' });
    expect(error?.code).toBe('42501');
  });

  test('Ana no puede usar la función de administración', async () => {
    for (const cuerpo of [
      { accion: 'crear', nombre: 'Intruso', email: 'intruso@ejemplo.com', clave: 'clave-intruso' },
      { accion: 'editar', id: bruno.id, nombre: 'Hackeado', email: BRUNO.email, clave: 'clave-robada' },
      { accion: 'estado', id: bruno.id, activo: false },
    ]) {
      expect((await llamar(ana.c, cuerpo)).estado).toBe(403);
    }
  });
});

describe('sin cuenta', () => {
  test('sin iniciar sesión no se lee ni se escribe nada', async () => {
    const c = cliente();
    for (const tabla of ['perfiles', 'sesiones', 'resumen_atletas', 'videos', 'notas_video', 'lista_videos', 'videos_vencidos']) {
      const { data, error } = await c.from(tabla).select('*');
      expect(data).toBeNull();
      expect(error?.code).toBe('42501');
    }
  });

  test('la función de administración rechaza a quien solo tiene la clave pública', async () => {
    const r = await fetch(`${API}/functions/v1/atletas`, {
      method: 'POST',
      headers: { apikey: CLAVE_PUBLICA, 'Content-Type': 'application/json' },
      body: JSON.stringify({ accion: 'crear', nombre: 'Intruso', email: 'i@ejemplo.com', clave: 'clave-intruso' }),
    });
    expect(r.status).toBe(401);
  });

  test('no hay registro público', async () => {
    const cuenta = { email: 'nuevo@ejemplo.com', password: 'clave-nueva-1' };
    const { data, error } = await cliente().auth.signUp(cuenta);
    expect(data.user).toBeNull();
    expect(error).not.toBeNull();
    // "invalid_credentials" y no "email_not_confirmed": la cuenta no llegó a existir.
    expect((await cliente().auth.signInWithPassword(cuenta)).error?.code).toBe('invalid_credentials');
  });
});

describe('asistencia', () => {
  test('una sola sesión por día', async () => {
    const { error } = await ana.c.from('sesiones').insert({ fecha: hoy, rpe: 5 });
    expect(error?.code).toBe('23505');
  });

  test('no se registra en el futuro ni con un RPE fuera de 1 a 10', async () => {
    expect((await ana.c.from('sesiones').insert({ fecha: hace(-1), rpe: 5 })).error?.code).toBe('42501');
    expect((await ana.c.from('sesiones').insert({ fecha: hace(9), rpe: 0 })).error?.code).toBe('23514');
    expect((await ana.c.from('sesiones').insert({ fecha: hace(9), rpe: 11 })).error?.code).toBe('23514');
  });

  test('corrige y borra sus propios registros', async () => {
    await ana.c.from('sesiones').insert({ fecha: hace(3), rpe: 9 });
    const corregida = await ana.c.from('sesiones').update({ rpe: 6 }).eq('fecha', hace(3)).select('rpe');
    expect(corregida.data).toEqual([{ rpe: 6 }]);
    const borrada = await ana.c.from('sesiones').delete().eq('fecha', hace(3)).select('rpe');
    expect(borrada.data).toHaveLength(1);
  });
});

describe('videos', () => {
  const MP4 = { contentType: 'video/mp4' };
  const archivo = new Blob([new Uint8Array(2000)], { type: 'video/mp4' });
  const serie = { ejercicio: 'Sentadilla', carga: 100, repeticiones: 5, rpe: 8 };
  const deposito = (s: Sesion) => s.c.storage.from('videos');
  const ruta = (s: Sesion, id: string) => `${s.id}/${id}.mp4`;
  const baja = async (s: Sesion, r: string) => (await deposito(s).download(r)).data?.size ?? null;
  const de = { ana: crypto.randomUUID(), bruno: crypto.randomUUID() };

  beforeAll(async () => {
    for (const [quien, id] of [[ana, de.ana], [bruno, de.bruno]] as const) {
      expect((await deposito(quien).upload(ruta(quien, id), archivo, MP4)).error).toBeNull();
      expect((await quien.c.from('videos').insert({ id, ...serie })).error).toBeNull();
    }
    const notas = [de.ana, de.bruno].map((video_id) => ({ video_id, segundo: 3.5, texto: 'Bajá más' }));
    expect((await admin.c.from('notas_video').insert(notas)).error).toBeNull();
  });

  test('cada atleta ve solo su video; el administrador ve los dos', async () => {
    for (const [quien, id] of [[ana, de.ana], [bruno, de.bruno]] as const) {
      for (const tabla of ['videos', 'lista_videos']) {
        expect((await quien.c.from(tabla).select('id')).data).toEqual([{ id }]);
      }
      expect(await baja(quien, ruta(quien, id))).toBe(2000);
      expect(await baja(admin, ruta(quien, id))).toBe(2000);
    }
    expect((await admin.c.from('lista_videos').select('atleta, disponible').order('atleta')).data).toEqual([
      { atleta: ANA.nombre, disponible: true },
      { atleta: BRUNO.nombre, disponible: true },
    ]);
  });

  test('Ana no puede ver, enlazar, listar, reemplazar ni borrar el archivo de Bruno', async () => {
    const ajeno = ruta(bruno, de.bruno);
    expect(await baja(ana, ajeno)).toBeNull();
    expect((await deposito(ana).createSignedUrl(ajeno, 60)).data).toBeNull();
    expect((await deposito(ana).list(bruno.id)).data).toEqual([]);
    expect((await deposito(ana).upload(ajeno, archivo, { ...MP4, upsert: true })).error).not.toBeNull();
    expect((await deposito(ana).move(ajeno, ruta(ana, crypto.randomUUID()))).error).not.toBeNull();
    expect((await deposito(ana).copy(ajeno, ruta(ana, crypto.randomUUID()))).error).not.toBeNull();
    await deposito(ana).remove([ajeno]);
    expect(await baja(bruno, ajeno)).toBe(2000);
  });

  test('Ana no puede subir a la carpeta de Bruno ni registrar un video a su nombre', async () => {
    const id = crypto.randomUUID();
    expect((await deposito(ana).upload(ruta(bruno, id), archivo, MP4)).error).not.toBeNull();
    expect((await ana.c.from('videos').insert({ id, ...serie, atleta_id: bruno.id })).error?.code).toBe('42501');
    // Tampoco una serie sin archivo, ni una que apunte al archivo de Bruno.
    expect((await ana.c.from('videos').insert({ id, ...serie })).error?.code).toBe('42501');
    expect((await ana.c.from('videos').insert({ id: de.bruno, ...serie })).error?.code).toMatch(/42501|23505/);
  });

  test('sin cuenta no se llega a ningún archivo', async () => {
    const c = cliente();
    const r = ruta(ana, de.ana);
    expect((await c.storage.from('videos').download(r)).data).toBeNull();
    expect((await c.storage.from('videos').upload(ruta(ana, crypto.randomUUID()), archivo, MP4)).error).not.toBeNull();
    expect((await fetch(`${API}/storage/v1/object/public/videos/${r}`)).ok).toBe(false);
    expect((await c.rpc('espacio_videos')).error?.code).toBe('42501');
  });

  test('solo se aceptan videos MP4 de hasta 20 MB, con nombre de video', async () => {
    const subir = async (r: string, cuerpo: Blob, tipo = 'video/mp4') =>
      (await deposito(ana).upload(r, cuerpo, { contentType: tipo })).error;
    expect(await subir(ruta(ana, crypto.randomUUID()), new Blob([new Uint8Array(21 * 1024 * 1024)]))).not.toBeNull();
    expect(await subir(ruta(ana, crypto.randomUUID()), new Blob(['hola']), 'text/html')).not.toBeNull();
    expect(await subir(`${ana.id}/cualquiera.mp4`, archivo)).not.toBeNull();
  });

  test('un atleta no puede escribir notas ni corregirse solo', async () => {
    expect((await ana.c.from('notas_video').insert({ video_id: de.ana, texto: 'Perfecto' })).error?.code).toBe('42501');
    expect((await ana.c.from('videos').update({ corregido_en: 'now' }).eq('id', de.ana).select()).data).toEqual([]);
    expect((await ana.c.from('videos').update({ rpe: 1 }).eq('id', de.ana)).error?.code).toBe('42501');
  });

  test('las notas le llegan al atleta recién cuando se envía la corrección, y solo a él', async () => {
    const notas = async (s: Sesion) => (await s.c.from('notas_video').select('segundo, texto')).data;
    expect(await notas(ana)).toEqual([]);
    expect((await admin.c.from('videos').update({ corregido_en: 'now' }).eq('id', de.ana)).error).toBeNull();
    expect(await notas(ana)).toEqual([{ segundo: 3.5, texto: 'Bajá más' }]);
    expect(await notas(bruno)).toEqual([]);
    expect((await ana.c.from('notas_video').delete().eq('video_id', de.ana).select()).data).toEqual([]);
  });

  test('un atleta borra un video sin corregir, pero no uno corregido', async () => {
    await deposito(ana).remove([ruta(ana, de.ana)]);
    expect(await baja(ana, ruta(ana, de.ana))).toBe(2000);
    expect((await ana.c.from('videos').delete().eq('id', de.ana).select()).data).toEqual([]);

    const id = crypto.randomUUID();
    await deposito(ana).upload(ruta(ana, id), archivo, MP4);
    await ana.c.from('videos').insert({ id, ...serie, carga: null });
    await deposito(ana).remove([ruta(ana, id)]);
    expect(await baja(ana, ruta(ana, id))).toBeNull();
    expect((await ana.c.from('videos').delete().eq('id', id).select('id')).data).toEqual([{ id }]);
  });

  test('a los 30 días de corregido se borra el archivo, y quedan la serie y las notas', async () => {
    const vencidos = async () => (await admin.c.from('videos_vencidos').select('archivo')).data!.map((v) => v.archivo);
    const corregidoHace = (dias: number) =>
      sql(`update public.videos set corregido_en = now() - interval '${dias} days' where id = '${de.ana}'`);
    corregidoHace(29);
    expect(await vencidos()).toEqual([]);
    corregidoHace(31);
    expect(await vencidos()).toEqual([ruta(ana, de.ana)]);
    expect((await deposito(admin).remove(await vencidos())).error).toBeNull();
    expect(await vencidos()).toEqual([]);
    expect((await ana.c.from('lista_videos').select('ejercicio, disponible')).data).toEqual([
      { ejercicio: serie.ejercicio, disponible: false },
    ]);
    expect((await ana.c.from('notas_video').select('texto')).data).toHaveLength(1);
  });

  test('un archivo que quedó a medio registrar se limpia al día siguiente', async () => {
    const r = ruta(bruno, crypto.randomUUID());
    await deposito(bruno).upload(r, archivo, MP4);
    const vencidos = async () => (await admin.c.from('videos_vencidos').select('archivo')).data;
    expect(await vencidos()).toEqual([]);
    sql(`update storage.objects set created_at = now() - interval '2 days' where name = '${r}'`);
    expect(await vencidos()).toEqual([{ archivo: r }]);
    await deposito(admin).remove([r]);
  });

  test('con el depósito lleno no se puede subir', async () => {
    const tamano = (n: number) =>
      sql(`update storage.objects set metadata = metadata || '{"size": ${n}}' where name = '${ruta(bruno, de.bruno)}'`);
    expect((await ana.c.rpc('espacio_videos')).data).toBe(0);
    tamano(950_000_000);
    expect((await ana.c.rpc('espacio_videos')).data).toBe(100);
    expect((await deposito(ana).upload(ruta(ana, crypto.randomUUID()), archivo, MP4)).error).not.toBeNull();
    tamano(2000);
  });

  test('un atleta desactivado no llega a sus videos ni puede subir', async () => {
    const activo = (si: boolean) => sql(`update public.perfiles set activo = ${si} where id = '${bruno.id}'`);
    activo(false);
    expect((await bruno.c.from('videos').select('id')).data).toEqual([]);
    expect(await baja(bruno, ruta(bruno, de.bruno))).toBeNull();
    expect((await deposito(bruno).upload(ruta(bruno, crypto.randomUUID()), archivo, MP4)).error).not.toBeNull();
    activo(true);
    expect(await baja(bruno, ruta(bruno, de.bruno))).toBe(2000);
  });
});

describe('administrador', () => {
  test('ve a los dos atletas con su resumen, y no puede tocar sus sesiones', async () => {
    const { data } = await admin.c.from('resumen_atletas').select('*').order('nombre');
    expect(data).toMatchObject([
      { nombre: ANA.nombre, ultimo_rpe: 7, ultima_fecha: hoy, dias_sin_registrar: 0 },
      { nombre: BRUNO.nombre, ultimo_rpe: 4, ultima_fecha: hoy, dias_sin_registrar: 0 },
    ]);
    const { data: tocadas } = await admin.c.from('sesiones').update({ rpe: 1 }).eq('atleta_id', ana.id).select();
    expect(tocadas).toEqual([]);
  });

  test('el resumen cuenta semana, mes y días sin registrar', async () => {
    const { id } = await llamar(admin.c, {
      accion: 'crear', nombre: 'Caro Ejemplo', email: 'caro@ejemplo.com', deporte: '', clave: 'clave-caro-1',
    });
    const leer = async () =>
      (await admin.c.from('resumen_atletas').select('*').eq('id', id).single()).data!;
    expect(await leer()).toMatchObject({ deporte: null, sesiones_semana: 0, ultimo_rpe: null, dias_sin_registrar: 0 });

    // Sin sesiones, los días se cuentan desde que se creó la cuenta.
    sql(`update public.perfiles set creado_en = now() - interval '6 days' where id = '${id}'`);
    expect((await leer()).dias_sin_registrar).toBe(6);

    sql(`insert into public.sesiones (atleta_id, fecha, rpe)
         select '${id}', privado.hoy() - n, 8 from generate_series(5, 45) n`);
    const esperado = sql(`select count(*) filter (where f >= date_trunc('week', privado.hoy())), '/',
                                 count(*) filter (where f >= date_trunc('month', privado.hoy()))
                          from (select privado.hoy() - n f from generate_series(5, 45) n) x`).split('|');
    expect(await leer()).toMatchObject({
      sesiones_semana: Number(esperado[0]), sesiones_mes: Number(esperado[2]), ultimo_rpe: 8, dias_sin_registrar: 5,
    });
  });

  test('edita a un atleta y le cambia la contraseña', async () => {
    const cambio = { accion: 'editar', id: bruno.id, nombre: 'Bruno Editado', email: 'BRUNO2@ejemplo.com', deporte: 'Judo', clave: 'otra-clave-1' };
    expect((await llamar(admin.c, cambio)).estado).toBe(200);
    await expect(entrar(BRUNO)).rejects.toThrow();
    const nuevo = await entrar({ email: 'bruno2@ejemplo.com', clave: 'otra-clave-1' });
    const { data } = await nuevo.c.from('perfiles').select('nombre, email, deporte');
    expect(data).toEqual([{ nombre: 'Bruno Editado', email: 'bruno2@ejemplo.com', deporte: 'Judo' }]);
  });

  test('los errores se entienden', async () => {
    expect(await llamar(admin.c, { accion: 'crear', ...ANA })).toEqual({ estado: 409, error: 'Ya hay una cuenta con ese email.' });
    expect((await llamar(admin.c, { accion: 'crear', ...ANA, clave: 'corta' })).estado).toBe(400);
    expect((await llamar(admin.c, { accion: 'estado', id: admin.id, activo: false })).estado).toBe(404);
    expect((await llamar(admin.c, { accion: 'constructor' })).estado).toBe(400);
  });

  test('un atleta desactivado pierde el acceso en el acto, aun con la app abierta, y se puede reactivar', async () => {
    expect((await llamar(admin.c, { accion: 'estado', id: ana.id, activo: false })).estado).toBe(200);
    expect((await ana.c.from('sesiones').select('*')).data).toEqual([]);
    expect((await ana.c.from('sesiones').insert({ fecha: hace(7), rpe: 5 })).error?.code).toBe('42501');
    await expect(entrar(ANA)).rejects.toThrow(/banned/i);

    expect((await llamar(admin.c, { accion: 'estado', id: ana.id, activo: true })).estado).toBe(200);
    const vuelta = await entrar(ANA);
    expect((await vuelta.c.from('sesiones').select('*')).data).toHaveLength(2);
  });

  test('el administrador es uno solo y entra con su clave', async () => {
    expect((await entrar(ADMIN)).id).toBe(admin.id);
  });
});

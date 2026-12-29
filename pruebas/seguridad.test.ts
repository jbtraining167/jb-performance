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
    for (const tabla of ['perfiles', 'sesiones', 'resumen_atletas']) {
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

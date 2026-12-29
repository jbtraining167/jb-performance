// Función del servidor para crear, editar y desactivar atletas.
//
// Crear cuentas exige la clave secreta del proyecto. Esa clave vive solo acá,
// en el servidor de Supabase, y nunca llega al celular. Antes de hacer nada se
// comprueba que quien llama sea un administrador activo.

const URL_BASE = Deno.env.get('SUPABASE_URL')!;
const SECRETA: string =
  JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default ??
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-supabase-api-version',
};

class Fallo extends Error {
  constructor(public estado: number, mensaje: string) {
    super(mensaje);
  }
}

const responder = (estado: number, cuerpo: unknown) =>
  Response.json(cuerpo, { status: estado, headers: CORS });

/** Pedido a la API del proyecto con la clave secreta. */
function pedir(ruta: string, metodo = 'GET', cuerpo?: unknown, extra: Record<string, string> = {}) {
  return fetch(URL_BASE + ruta, {
    method: metodo,
    headers: { apikey: SECRETA, 'Content-Type': 'application/json', ...extra },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
}

async function exigirAdmin(req: Request) {
  const autorizacion = req.headers.get('Authorization') ?? '';
  const r = await pedir('/auth/v1/user', 'GET', undefined, { Authorization: autorizacion });
  if (!r.ok) throw new Fallo(401, 'Tu sesión venció. Volvé a entrar.');
  const { id } = await r.json();
  const p = await pedir(`/rest/v1/perfiles?id=eq.${id}&rol=eq.admin&activo=is.true&select=id`);
  if (!p.ok) throw new Error(`perfiles: ${p.status} ${await p.text()}`);
  if ((await p.json()).length !== 1) throw new Fallo(403, 'Solo el administrador puede hacer esto.');
}

// ------------------------------------------------------------- validación

const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

function leerNombre(v: unknown) {
  const nombre = texto(v);
  if (nombre.length < 2 || nombre.length > 80) throw new Fallo(400, 'Escribí el nombre del atleta.');
  return nombre;
}

function leerEmail(v: unknown) {
  const email = texto(v).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Fallo(400, 'El email no es válido.');
  return email;
}

function leerDeporte(v: unknown) {
  const deporte = texto(v);
  if (deporte.length > 60) throw new Fallo(400, 'El deporte es demasiado largo.');
  return deporte || null;
}

function leerClave(v: unknown) {
  if (typeof v !== 'string' || v.length < 8) {
    throw new Fallo(400, 'La contraseña tiene que tener al menos 8 caracteres.');
  }
  return v;
}

function leerId(v: unknown) {
  if (typeof v !== 'string' || !/^[0-9a-f-]{36}$/i.test(v)) throw new Fallo(400, 'Falta indicar el atleta.');
  return v;
}

// ------------------------------------------------------------- cuentas

/** Traduce los errores del servicio de cuentas a algo que se entienda. */
async function revisarCuenta(r: Response) {
  if (r.ok) return r.json();
  const { error_code = '', msg = '' } = await r.json().catch(() => ({}));
  if (error_code === 'email_exists') throw new Fallo(409, 'Ya hay una cuenta con ese email.');
  if (error_code === 'weak_password') throw new Fallo(400, 'La contraseña es muy débil. Probá con otra.');
  if (error_code === 'email_address_invalid') throw new Fallo(400, 'El email no es válido.');
  throw new Error(`auth: ${r.status} ${error_code} ${msg}`);
}

/** Solo se tocan atletas: el administrador no se puede desactivar a sí mismo por error. */
async function cambiarPerfil(id: string, cambios: Record<string, unknown>) {
  const r = await pedir(`/rest/v1/perfiles?id=eq.${id}&rol=eq.atleta`, 'PATCH', cambios, {
    Prefer: 'return=representation',
  });
  if (!r.ok) throw new Error(`perfiles: ${r.status} ${await r.text()}`);
  if ((await r.json()).length !== 1) throw new Fallo(404, 'No encontré a ese atleta.');
}

async function exigirAtleta(id: string) {
  const r = await pedir(`/rest/v1/perfiles?id=eq.${id}&rol=eq.atleta&select=id`);
  if (!r.ok) throw new Error(`perfiles: ${r.status} ${await r.text()}`);
  if ((await r.json()).length !== 1) throw new Fallo(404, 'No encontré a ese atleta.');
}

async function crear(datos: Record<string, unknown>) {
  const nombre = leerNombre(datos.nombre);
  const email = leerEmail(datos.email);
  const deporte = leerDeporte(datos.deporte);
  const password = leerClave(datos.clave);

  const { id } = await revisarCuenta(
    await pedir('/auth/v1/admin/users', 'POST', { email, password, email_confirm: true }),
  );
  const r = await pedir('/rest/v1/perfiles', 'POST', { id, nombre, email, deporte, rol: 'atleta' });
  if (!r.ok) {
    // Sin perfil la cuenta no sirve: se borra para poder reintentar con el mismo email.
    await pedir(`/auth/v1/admin/users/${id}`, 'DELETE');
    throw new Error(`perfiles: ${r.status} ${await r.text()}`);
  }
  return { id };
}

async function editar(datos: Record<string, unknown>) {
  const id = leerId(datos.id);
  const nombre = leerNombre(datos.nombre);
  const email = leerEmail(datos.email);
  const deporte = leerDeporte(datos.deporte);
  const cuenta: Record<string, unknown> = { email, email_confirm: true };
  if (datos.clave) cuenta.password = leerClave(datos.clave);

  await exigirAtleta(id);
  await revisarCuenta(await pedir(`/auth/v1/admin/users/${id}`, 'PUT', cuenta));
  await cambiarPerfil(id, { nombre, email, deporte });
  return { id };
}

async function cambiarEstado(datos: Record<string, unknown>) {
  const id = leerId(datos.id);
  if (typeof datos.activo !== 'boolean') throw new Fallo(400, 'Falta indicar el estado.');
  // Primero el perfil: las reglas de la base cortan el acceso en el acto,
  // aunque el atleta tenga la app abierta. Después se bloquea el ingreso.
  await cambiarPerfil(id, { activo: datos.activo });
  await revisarCuenta(
    await pedir(`/auth/v1/admin/users/${id}`, 'PUT', { ban_duration: datos.activo ? 'none' : '876000h' }),
  );
  return { id };
}

const ACCIONES: Record<string, (datos: Record<string, unknown>) => Promise<unknown>> = {
  crear,
  editar,
  estado: cambiarEstado,
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    if (req.method !== 'POST') throw new Fallo(405, 'Método no permitido.');
    await exigirAdmin(req);
    const datos = await req.json().catch(() => null);
    const accion = datos && Object.hasOwn(ACCIONES, datos.accion) ? ACCIONES[datos.accion] : undefined;
    if (!accion) throw new Fallo(400, 'Acción desconocida.');
    return responder(200, await accion(datos));
  } catch (e) {
    if (e instanceof Fallo) return responder(e.estado, { error: e.message });
    console.error(e);
    return responder(500, { error: 'Algo falló en el servidor. Probá de nuevo en un rato.' });
  }
});

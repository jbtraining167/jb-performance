// Deja la base local con un administrador y dos atletas de ejemplo.
// Los atletas se crean por el mismo camino que usa la app (la función "atletas").
import { execFileSync } from 'node:child_process';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const API = 'http://127.0.0.1:54321';
export const CLAVE_PUBLICA = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'; // la de toda base local
const BASE = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';

export const ADMIN = { email: 'admin@ejemplo.com', clave: 'clave-admin-1' };
export const ANA = { nombre: 'Ana Ejemplo', email: 'ana@ejemplo.com', deporte: 'Rugby', clave: 'clave-ana-1' };
export const BRUNO = { nombre: 'Bruno Ejemplo', email: 'bruno@ejemplo.com', deporte: 'Básquet', clave: 'clave-bruno-1' };

export const sql = (texto: string) =>
  execFileSync('psql', [BASE, '-v', 'ON_ERROR_STOP=1', '-qtA', '-c', texto], { encoding: 'utf8' }).trim();
const sqlArchivo = (ruta: string) => execFileSync('psql', [BASE, '-v', 'ON_ERROR_STOP=1', '-q', '-f', ruta]);

export const cliente = (): SupabaseClient =>
  createClient(API, CLAVE_PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });

export async function entrar({ email, clave }: { email: string; clave: string }) {
  const c = cliente();
  const { data, error } = await c.auth.signInWithPassword({ email, password: clave });
  if (error) throw error;
  return { c, id: data.user.id };
}

export async function preparar() {
  const local = JSON.parse(execFileSync('npx', ['--yes', 'supabase', 'status', '-o', 'json'], { encoding: 'utf8' }));
  for (const deposito of ['videos', 'fotos']) {
    const vaciado = await createClient(API, local.SECRET_KEY).storage.emptyBucket(deposito);
    if (vaciado.error) throw vaciado.error;
  }
  sql('delete from auth.users');
  const r = await fetch(`${API}/auth/v1/admin/users`, {
    method: 'POST',
    headers: { apikey: local.SECRET_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN.email, password: ADMIN.clave, email_confirm: true }),
  });
  if (!r.ok) throw new Error(await r.text());
  sqlArchivo('supabase/crear_administrador.sql');

  const admin = await entrar(ADMIN);
  for (const atleta of [ANA, BRUNO]) {
    const { error } = await admin.c.functions.invoke('atletas', { body: { accion: 'crear', ...atleta } });
    if (error) throw new Error(`${atleta.nombre}: ${await error.context?.text?.()}`);
  }
  return admin;
}

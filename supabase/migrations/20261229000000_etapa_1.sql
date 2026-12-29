-- JB PERFORMANCE SYSTEM · Etapa 1
-- Perfiles, sesiones de entrenamiento y reglas de acceso.
--
-- La regla central: cada atleta lee y escribe únicamente sus propias filas.
-- La aplica la base de datos (Row Level Security), no la pantalla.

-- ---------------------------------------------------------------- tablas

create table public.perfiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  rol        text not null default 'atleta' check (rol in ('admin', 'atleta')),
  nombre     text not null check (char_length(btrim(nombre)) between 2 and 80),
  email      text not null,
  deporte    text check (char_length(deporte) <= 60),
  activo     boolean not null default true,
  creado_en  timestamptz not null default now()
);

create table public.sesiones (
  id              uuid primary key default gen_random_uuid(),
  atleta_id       uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  fecha           date not null,
  rpe             smallint not null check (rpe between 1 and 10),
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  -- Una sesión por día. También es el índice que usan todas las consultas.
  unique (atleta_id, fecha)
);

-- ---------------------------------------------- funciones internas
-- Viven en un esquema que la API no publica.

create schema privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated, service_role;

-- El día de hoy en Argentina, sin importar la hora del servidor.
create function privado.hoy() returns date
language sql stable set search_path = ''
as $$ select (now() at time zone 'America/Argentina/Buenos_Aires')::date $$;

-- Rol de quien hace el pedido, o nada si la cuenta está desactivada.
-- Es "security definer" para poder leer perfiles sin disparar sus propias reglas.
create function privado.rol_activo() returns text
language sql stable security definer set search_path = ''
as $$ select rol from public.perfiles where id = auth.uid() and activo $$;

create function privado.marcar_actualizacion() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end $$;

revoke all on all functions in schema privado from public;
grant execute on function privado.hoy(), privado.rol_activo() to authenticated, service_role;

create trigger sesiones_actualizacion
  before update on public.sesiones
  for each row execute function privado.marcar_actualizacion();

-- -------------------------------------------------------- permisos
-- Se quita todo y se da solo lo necesario. Nadie sin iniciar sesión llega a nada.

revoke all on public.perfiles, public.sesiones from anon, authenticated, service_role;

-- Los perfiles se crean y editan solo desde la función "atletas" del servidor.
grant select on public.perfiles to authenticated;
grant select, insert, update, delete on public.perfiles to service_role;

-- El atleta no puede elegir a nombre de quién registra: atleta_id sale de su sesión.
grant select, delete on public.sesiones to authenticated;
grant insert (fecha, rpe) on public.sesiones to authenticated;
grant update (rpe) on public.sesiones to authenticated;

-- ------------------------------------------------ reglas por fila

alter table public.perfiles enable row level security;
alter table public.sesiones enable row level security;

create policy "Cada uno ve su perfil; el administrador ve todos"
  on public.perfiles for select to authenticated
  using (id = (select auth.uid()) or (select privado.rol_activo()) = 'admin');

create policy "El atleta ve sus sesiones; el administrador ve todas"
  on public.sesiones for select to authenticated
  using (
    (select privado.rol_activo()) = 'admin'
    or (atleta_id = (select auth.uid()) and (select privado.rol_activo()) = 'atleta')
  );

create policy "El atleta registra sus sesiones, nunca en el futuro"
  on public.sesiones for insert to authenticated
  with check (
    atleta_id = (select auth.uid())
    and (select privado.rol_activo()) = 'atleta'
    and fecha <= (select privado.hoy())
  );

create policy "El atleta corrige sus sesiones"
  on public.sesiones for update to authenticated
  using (atleta_id = (select auth.uid()) and (select privado.rol_activo()) = 'atleta')
  with check (atleta_id = (select auth.uid()) and (select privado.rol_activo()) = 'atleta');

create policy "El atleta borra sus sesiones"
  on public.sesiones for delete to authenticated
  using (atleta_id = (select auth.uid()) and (select privado.rol_activo()) = 'atleta');

-- ------------------------------------ resumen para el administrador
-- "security_invoker" hace que la vista respete las reglas de arriba:
-- si la consulta un atleta, solo encuentra su propia fila.

create view public.resumen_atletas with (security_invoker = true) as
select
  p.id, p.nombre, p.email, p.deporte, p.activo,
  c.semana::int                as sesiones_semana,
  c.mes::int                   as sesiones_mes,
  u.fecha                      as ultima_fecha,
  u.rpe                        as ultimo_rpe,
  privado.hoy() - coalesce(u.fecha, (p.creado_en at time zone 'America/Argentina/Buenos_Aires')::date)
                               as dias_sin_registrar
from public.perfiles p
cross join lateral (
  select
    count(*) filter (where s.fecha >= date_trunc('week',  privado.hoy())::date) as semana,
    count(*) filter (where s.fecha >= date_trunc('month', privado.hoy())::date) as mes
  from public.sesiones s
  where s.atleta_id = p.id and s.fecha > privado.hoy() - 32
) c
left join lateral (
  select s.fecha, s.rpe from public.sesiones s
  where s.atleta_id = p.id order by s.fecha desc limit 1
) u on true
where p.rol = 'atleta';

revoke all on public.resumen_atletas from anon, authenticated, service_role;
grant select on public.resumen_atletas to authenticated;

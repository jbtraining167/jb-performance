-- JB PERFORMANCE SYSTEM · Etapa 3: perfiles y comunidad
--
-- Lo que un atleta ve de otro: nombre, deporte y lo que cada uno elija contar en su presentación.
-- El email, la asistencia, el RPE, los videos y los datos privados siguen siendo solo suyos y del administrador.

-- ---------------------------------------------------------------- tablas

-- Lo que ven todos.
create table public.presentaciones (
  perfil_id    uuid primary key default auth.uid() references public.perfiles (id) on delete cascade,
  foto         uuid, -- archivo fotos/<perfil_id>/<foto>.jpg
  club         text check (char_length(club) <= 60),
  puesto       text check (char_length(puesto) <= 60),
  descripcion  text check (char_length(descripcion) <= 600),
  instagram    text check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  whatsapp     text check (whatsapp ~ '^[0-9]{8,15}$')
);

-- Lo que ven solo el atleta y el administrador.
create table public.datos_privados (
  perfil_id   uuid primary key default auth.uid() references public.perfiles (id) on delete cascade,
  nacimiento  date check (nacimiento >= '1920-01-01'),
  peso        numeric(4, 1) check (peso between 20 and 300), -- kilos
  altura      smallint check (altura between 100 and 250), -- centímetros
  objetivo    text check (char_length(objetivo) <= 600),
  lesiones    text check (char_length(lesiones) <= 600)
);

create table public.publicaciones (
  id         uuid primary key, -- lo elige la app: es también el nombre de la foto
  autor_id   uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  texto      text not null default '' check (char_length(texto) <= 2000),
  con_foto   boolean not null default false,
  fijada     boolean not null default false,
  creado_en  timestamptz not null default now(),
  check (con_foto or char_length(btrim(texto)) > 0)
);
create index publicaciones_por_fecha on public.publicaciones (creado_en desc);
create index publicaciones_por_autor on public.publicaciones (autor_id);

create table public.comentarios (
  id              uuid primary key default gen_random_uuid(),
  publicacion_id  uuid not null references public.publicaciones (id) on delete cascade,
  autor_id        uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  texto           text not null check (char_length(btrim(texto)) between 1 and 1000),
  creado_en       timestamptz not null default now()
);
create index comentarios_por_publicacion on public.comentarios (publicacion_id, creado_en);
create index comentarios_por_autor on public.comentarios (autor_id);

-- ---------------------------------------------- funciones internas

-- La única puerta por la que un atleta conoce a otro. No incluye el email.
create function privado.miembros() returns table (id uuid, nombre text, deporte text, rol text, activo boolean)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.nombre, p.deporte, p.rol, p.activo from public.perfiles p
  where (select privado.rol_activo()) is not null
$$;

-- El plan gratuito da 1 GB en total: 800 MB para videos y 150 MB para fotos.
create or replace function privado.espacio_videos() returns integer
language sql stable security definer set search_path = ''
as $$
  select (coalesce(sum((o.metadata ->> 'size')::bigint), 0) * 100 / 800000000)::integer
  from storage.objects o where o.bucket_id = 'videos'
$$;
create function privado.espacio_fotos() returns integer
language sql stable security definer set search_path = ''
as $$
  select (coalesce(sum((o.metadata ->> 'size')::bigint), 0) * 100 / 150000000)::integer
  from storage.objects o where o.bucket_id = 'fotos'
$$;

revoke all on function privado.miembros(), privado.espacio_fotos() from public;
grant execute on function privado.miembros(), privado.espacio_fotos() to authenticated;

-- -------------------------------------------------------- permisos

revoke all on public.presentaciones, public.datos_privados, public.publicaciones, public.comentarios
  from anon, authenticated, service_role;

-- Nadie elige a nombre de quién escribe: el autor sale de su sesión.
grant select on public.presentaciones to authenticated;
grant insert (foto, club, puesto, descripcion, instagram, whatsapp) on public.presentaciones to authenticated;
grant update (foto, club, puesto, descripcion, instagram, whatsapp) on public.presentaciones to authenticated;

grant select on public.datos_privados to authenticated;
grant insert (nacimiento, peso, altura, objetivo, lesiones) on public.datos_privados to authenticated;
grant update (nacimiento, peso, altura, objetivo, lesiones) on public.datos_privados to authenticated;

grant select, delete on public.publicaciones, public.comentarios to authenticated;
grant insert (id, texto, con_foto) on public.publicaciones to authenticated;
grant update (fijada) on public.publicaciones to authenticated;
grant insert (publicacion_id, texto) on public.comentarios to authenticated;

-- ------------------------------------------------ reglas por fila

alter table public.presentaciones enable row level security;
alter table public.datos_privados enable row level security;
alter table public.publicaciones enable row level security;
alter table public.comentarios enable row level security;

create policy "Se ven las presentaciones de quienes están activos"
  on public.presentaciones for select to authenticated
  using (
    (select privado.rol_activo()) = 'admin'
    or perfil_id in (select m.id from privado.miembros() m where m.activo)
  );
create policy "Cada uno crea su presentación"
  on public.presentaciones for insert to authenticated
  with check (perfil_id = (select auth.uid()) and (select privado.rol_activo()) is not null);
create policy "Cada uno cambia su presentación"
  on public.presentaciones for update to authenticated
  using (perfil_id = (select auth.uid()) and (select privado.rol_activo()) is not null)
  with check (perfil_id = (select auth.uid()) and (select privado.rol_activo()) is not null);

create policy "Los datos privados los ven el atleta y el administrador"
  on public.datos_privados for select to authenticated
  using (
    (select privado.rol_activo()) = 'admin'
    or (perfil_id = (select auth.uid()) and (select privado.rol_activo()) = 'atleta')
  );
create policy "El atleta carga sus datos privados"
  on public.datos_privados for insert to authenticated
  with check (perfil_id = (select auth.uid()) and (select privado.rol_activo()) = 'atleta');
create policy "El atleta cambia sus datos privados"
  on public.datos_privados for update to authenticated
  using (perfil_id = (select auth.uid()) and (select privado.rol_activo()) = 'atleta')
  with check (perfil_id = (select auth.uid()) and (select privado.rol_activo()) = 'atleta');

create policy "Los miembros activos leen las publicaciones"
  on public.publicaciones for select to authenticated
  using ((select privado.rol_activo()) is not null);
create policy "Los miembros activos publican a su nombre"
  on public.publicaciones for insert to authenticated
  with check (
    autor_id = (select auth.uid())
    and (select privado.rol_activo()) is not null
    and (
      not con_foto
      or exists (
        select 1 from storage.objects o
        where o.bucket_id = 'fotos' and o.name = publicaciones.autor_id || '/' || publicaciones.id || '.jpg'
      )
    )
  );
create policy "Solo el administrador fija publicaciones"
  on public.publicaciones for update to authenticated
  using ((select privado.rol_activo()) = 'admin')
  with check ((select privado.rol_activo()) = 'admin');
create policy "Cada uno borra lo que publicó; el administrador, todo"
  on public.publicaciones for delete to authenticated
  using (
    (select privado.rol_activo()) = 'admin'
    or (autor_id = (select auth.uid()) and (select privado.rol_activo()) is not null)
  );

create policy "Los miembros activos leen los comentarios"
  on public.comentarios for select to authenticated
  using ((select privado.rol_activo()) is not null);
create policy "Los miembros activos comentan a su nombre"
  on public.comentarios for insert to authenticated
  with check (autor_id = (select auth.uid()) and (select privado.rol_activo()) is not null);
create policy "Cada uno borra lo que comentó; el administrador, todo"
  on public.comentarios for delete to authenticated
  using (
    (select privado.rol_activo()) = 'admin'
    or (autor_id = (select auth.uid()) and (select privado.rol_activo()) is not null)
  );

-- ------------------------------------------------ depósito de fotos
-- Perfiles y publicaciones: fotos/<autor_id>/<id>.jpg

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 1024 * 1024, array['image/jpeg']);

create policy "Los miembros activos ven las fotos"
  on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and (select privado.rol_activo()) is not null);

create policy "Cada uno sube fotos a su carpeta, si queda lugar"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos'
    and (select privado.rol_activo()) is not null
    and name ~ ('^' || (select auth.uid()) || '/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.jpg$')
    and (select privado.espacio_fotos()) < 100
  );

create policy "Cada uno borra sus fotos; el administrador, todas"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'fotos' and (
      (select privado.rol_activo()) = 'admin'
      or ((select privado.rol_activo()) is not null and (storage.foldername(name))[1] = (select auth.uid())::text)
    )
  );

-- --------------------------------------------------------- vistas
-- "security_invoker": respetan las reglas de arriba. De quien está desactivado queda solo el nombre.

create view public.comunidad with (security_invoker = true) as
select
  m.id, m.nombre, m.rol, m.activo, case when m.activo then m.deporte end as deporte,
  p.foto, p.club, p.puesto, p.descripcion, p.instagram, p.whatsapp
from privado.miembros() m
left join public.presentaciones p on p.perfil_id = m.id and m.activo;

create view public.lista_publicaciones with (security_invoker = true) as
select
  p.id, p.autor_id, p.texto, p.con_foto, p.fijada, p.creado_en,
  c.nombre as autor, c.rol as autor_rol, c.foto as autor_foto,
  x.comentarios, greatest(p.creado_en, x.ultimo) as ultima_novedad
from public.publicaciones p
join public.comunidad c on c.id = p.autor_id
cross join lateral (
  select count(*)::integer as comentarios, max(creado_en) as ultimo
  from public.comentarios where publicacion_id = p.id
) x;

create view public.lista_comentarios with (security_invoker = true) as
select
  x.id, x.publicacion_id, x.autor_id, x.texto, x.creado_en,
  c.nombre as autor, c.rol as autor_rol, c.foto as autor_foto
from public.comentarios x
join public.comunidad c on c.id = x.autor_id;

-- Fotos que ya no usa nadie: las reemplazadas y las que quedaron a medio publicar.
-- Las borra la app del administrador al abrirse.
create view public.fotos_sueltas with (security_invoker = true) as
select o.name as archivo
from storage.objects o
where o.bucket_id = 'fotos'
  and o.created_at < now() - interval '1 day'
  and not exists (select 1 from public.presentaciones p where o.name = p.perfil_id || '/' || p.foto || '.jpg')
  and not exists (select 1 from public.publicaciones p where p.con_foto and o.name = p.autor_id || '/' || p.id || '.jpg');

revoke all on public.comunidad, public.lista_publicaciones, public.lista_comentarios, public.fotos_sueltas
  from anon, authenticated, service_role;
grant select on public.comunidad, public.lista_publicaciones, public.lista_comentarios, public.fotos_sueltas to authenticated;

-- JB PERFORMANCE SYSTEM · Etapa 2: videos
-- El atleta sube el video de una serie y el administrador lo corrige con notas.
--
-- El archivo va a un depósito privado, en una carpeta por atleta: <atleta_id>/<video_id>.mp4
-- Primero se sube el archivo y recién después se registra la serie en "videos".

-- ---------------------------------------------------------------- tablas

create table public.videos (
  id            uuid primary key, -- lo elige la app: es también el nombre del archivo
  atleta_id     uuid not null default auth.uid() references public.perfiles (id) on delete cascade,
  fecha         date not null default privado.hoy(),
  ejercicio     text not null check (char_length(btrim(ejercicio)) between 2 and 60),
  carga         numeric(4, 1) check (carga > 0), -- en kilos; vacía es peso corporal
  repeticiones  smallint not null check (repeticiones between 1 and 200),
  rpe           smallint not null check (rpe between 1 and 10),
  corregido_en  timestamptz, -- al completarse, el atleta pasa a ver las notas
  creado_en     timestamptz not null default now()
);
create index videos_por_atleta on public.videos (atleta_id, creado_en desc);

create table public.notas_video (
  id         uuid primary key default gen_random_uuid(),
  video_id   uuid not null references public.videos (id) on delete cascade,
  segundo    numeric(5, 1) check (segundo >= 0), -- vacío es un comentario general
  texto      text not null check (char_length(btrim(texto)) between 1 and 1000),
  creado_en  timestamptz not null default now()
);
create index notas_por_video on public.notas_video (video_id);

-- -------------------------------------------------------- permisos

revoke all on public.videos, public.notas_video from anon, authenticated, service_role;

grant select, delete on public.videos to authenticated;
grant insert (id, ejercicio, carga, repeticiones, rpe) on public.videos to authenticated;
grant update (corregido_en) on public.videos to authenticated;

grant select, delete on public.notas_video to authenticated;
grant insert (video_id, segundo, texto) on public.notas_video to authenticated;

-- ------------------------------------------------ reglas por fila

alter table public.videos enable row level security;
alter table public.notas_video enable row level security;

create policy "El atleta ve sus videos; el administrador ve todos"
  on public.videos for select to authenticated
  using (
    (select privado.rol_activo()) = 'admin'
    or (atleta_id = (select auth.uid()) and (select privado.rol_activo()) = 'atleta')
  );

create policy "El atleta registra un video que ya subió"
  on public.videos for insert to authenticated
  with check (
    atleta_id = (select auth.uid())
    and (select privado.rol_activo()) = 'atleta'
    and exists (
      select 1 from storage.objects o
      where o.bucket_id = 'videos' and o.name = videos.atleta_id || '/' || videos.id || '.mp4'
    )
  );

create policy "Solo el administrador da un video por corregido"
  on public.videos for update to authenticated
  using ((select privado.rol_activo()) = 'admin')
  with check ((select privado.rol_activo()) = 'admin');

create policy "El atleta borra lo que no está corregido; el administrador, todo"
  on public.videos for delete to authenticated
  using (
    (select privado.rol_activo()) = 'admin'
    or (atleta_id = (select auth.uid()) and (select privado.rol_activo()) = 'atleta' and corregido_en is null)
  );

-- La consulta a "videos" respeta las reglas de arriba: el atleta solo encuentra los suyos.
create policy "El atleta ve las notas cuando la corrección fue enviada"
  on public.notas_video for select to authenticated
  using (
    (select privado.rol_activo()) = 'admin'
    or exists (select 1 from public.videos v where v.id = video_id and v.corregido_en is not null)
  );

create policy "Solo el administrador escribe notas"
  on public.notas_video for insert to authenticated
  with check ((select privado.rol_activo()) = 'admin');

create policy "Solo el administrador borra notas"
  on public.notas_video for delete to authenticated
  using ((select privado.rol_activo()) = 'admin');

-- ------------------------------------------- depósito de archivos

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', false, 20 * 1024 * 1024, array['video/mp4']);

-- Porcentaje ocupado. El plan gratuito da 1 GB: se corta en 950 MB para no pasarse nunca.
create function privado.espacio_videos() returns integer
language sql stable security definer set search_path = ''
as $$
  select (coalesce(sum((o.metadata ->> 'size')::bigint), 0) * 100 / 950000000)::integer
  from storage.objects o where o.bucket_id = 'videos'
$$;
revoke all on function privado.espacio_videos() from public;
grant execute on function privado.espacio_videos() to authenticated;

create function public.espacio_videos() returns integer
language sql stable set search_path = ''
as $$ select privado.espacio_videos() $$;
revoke all on function public.espacio_videos() from public, anon, authenticated, service_role;
grant execute on function public.espacio_videos() to authenticated;

create policy "El atleta ve sus archivos de video; el administrador ve todos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'videos' and (
      (select privado.rol_activo()) = 'admin'
      or ((select privado.rol_activo()) = 'atleta' and (storage.foldername(name))[1] = (select auth.uid())::text)
    )
  );

create policy "El atleta sube videos a su carpeta, si queda lugar"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'videos'
    and (select privado.rol_activo()) = 'atleta'
    and name ~ ('^' || (select auth.uid()) || '/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.mp4$')
    and (select privado.espacio_videos()) < 100
  );

create policy "El atleta borra archivos sin corregir; el administrador, todos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'videos' and (
      (select privado.rol_activo()) = 'admin'
      or (
        (select privado.rol_activo()) = 'atleta'
        and (storage.foldername(name))[1] = (select auth.uid())::text
        and not exists (
          select 1 from public.videos v
          where objects.name = v.atleta_id || '/' || v.id || '.mp4' and v.corregido_en is not null
        )
      )
    )
  );

-- --------------------------------------------------------- vistas
-- "security_invoker": cada uno encuentra solo lo que las reglas le dejan ver.

create view public.lista_videos with (security_invoker = true) as
select
  v.id, v.atleta_id, p.nombre as atleta, v.fecha, v.ejercicio, v.carga, v.repeticiones, v.rpe,
  v.corregido_en, v.creado_en,
  (v.corregido_en at time zone 'America/Argentina/Buenos_Aires')::date + 30 as se_borra,
  o.id is not null as disponible
from public.videos v
join public.perfiles p on p.id = v.atleta_id
left join storage.objects o on o.bucket_id = 'videos' and o.name = v.atleta_id || '/' || v.id || '.mp4';

-- Archivos que ya no hacen falta: los corregidos hace 30 días y los que quedaron a medio subir.
-- Los borra la app del administrador al abrirse. Las series y las notas quedan.
create view public.videos_vencidos with (security_invoker = true) as
select o.name as archivo
from storage.objects o
left join public.videos v on o.name = v.atleta_id || '/' || v.id || '.mp4'
where o.bucket_id = 'videos'
  and (
    v.corregido_en < now() - interval '30 days'
    or (v.id is null and o.created_at < now() - interval '1 day')
  );

revoke all on public.lista_videos, public.videos_vencidos from anon, authenticated, service_role;
grant select on public.lista_videos, public.videos_vencidos to authenticated;

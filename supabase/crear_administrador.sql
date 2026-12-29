-- Convierte en administrador a la primera cuenta creada en el proyecto (la tuya).
-- Se usa una sola vez, después de crear tu usuario en Authentication > Users.

do $$
begin
  if exists (select 1 from public.perfiles where rol = 'admin') then
    raise exception 'Ya hay un administrador. No hace falta correr esto de nuevo.';
  elsif (select count(*) from auth.users) <> 1 then
    raise exception 'Tiene que haber exactamente un usuario creado (el tuyo) y hay %.', (select count(*) from auth.users);
  end if;
  insert into public.perfiles (id, rol, nombre, email)
  select id, 'admin', 'JB', email from auth.users;
end $$;

select 'Listo: sos administrador' as resultado, email from public.perfiles where rol = 'admin';

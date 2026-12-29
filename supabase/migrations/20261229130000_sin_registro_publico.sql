-- Nadie puede crearse una cuenta por su lado, aunque el registro esté
-- habilitado en el panel de Supabase.
--
-- Las cuentas que crea el administrador nacen con el email ya confirmado. Las
-- del registro público, no. El control corre al cerrar la operación, cuando el
-- servicio de cuentas ya marcó la confirmación.

create function privado.exigir_cuenta_confirmada() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from auth.users where id = new.id and email_confirmed_at is null) then
    raise exception 'No hay registro público: las cuentas las crea el administrador.';
  end if;
  return null;
end $$;

revoke all on function privado.exigir_cuenta_confirmada() from public;

create constraint trigger sin_registro_publico
  after insert on auth.users
  deferrable initially deferred
  for each row execute function privado.exigir_cuenta_confirmada();

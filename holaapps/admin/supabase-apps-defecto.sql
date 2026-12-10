-- Hola Apps · apps encendidas por defecto para cuentas nuevas. Seguro de correr más de una vez.
-- Las cuentas nuevas quedan solo con PlatIA, PrecIA, Organic y ReadyFlipGo (más la app desde la que se registraron, si la envían en app_registro).
-- Solo actúa al crear una cuenta (INSERT); no toca a los usuarios existentes. Si el registro ya trae apps_deshabilitadas, se respeta.
-- Una app nueva que se agregue a apps.json queda encendida para todos hasta que se sume a la lista de abajo.
create schema if not exists private;

create or replace function private.apps_por_defecto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  apagadas text[] := array['agendia', 'habitos', 'numerica', 'palabritas', 'gamers'];
  origen text := coalesce(new.raw_user_meta_data ->> 'app_registro', '');
begin
  if new.raw_user_meta_data ? 'apps_deshabilitadas' then
    return new;
  end if;
  new.raw_user_meta_data := coalesce(new.raw_user_meta_data, '{}'::jsonb)
    || jsonb_build_object('apps_deshabilitadas', to_jsonb(array_remove(apagadas, origen)));
  return new;
end;
$$;

revoke all on function private.apps_por_defecto() from public, anon, authenticated;

drop trigger if exists hola_apps_por_defecto on auth.users;
create trigger hola_apps_por_defecto
  before insert on auth.users
  for each row execute function private.apps_por_defecto();

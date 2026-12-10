-- Hola Apps · panel de superadmin y parceros reales. Seguro de correr más de una vez.

-- 1) Registro de acciones del panel (solo lo lee el superadmin; lo escribe la función admin-usuarios).
create table if not exists public.admin_registro (
  id        bigint generated always as identity primary key,
  por       uuid references auth.users (id) on delete set null,
  objetivo  uuid,
  correo    text,
  accion    text not null,
  detalle   jsonb,
  creado_en timestamptz not null default now()
);
create index if not exists admin_registro_por on public.admin_registro (por);
create index if not exists admin_registro_fecha on public.admin_registro (creado_en desc);
alter table public.admin_registro enable row level security;
drop policy if exists "registro: leer superadmin" on public.admin_registro;
create policy "registro: leer superadmin" on public.admin_registro for select to authenticated using (private.es_super());

-- 2) Parceros reales: cada jugador decide si comparte su lista de juegos (por defecto no).
alter table public.gamers_perfiles add column if not exists compartir boolean not null default false;
alter table public.gamers_perfiles add column if not exists juegos text[] not null default '{}';
alter table public.gamers_perfiles add column if not exists plataformas text[] not null default '{}';
alter table public.gamers_perfiles drop constraint if exists gamers_perfiles_limites;
alter table public.gamers_perfiles add constraint gamers_perfiles_limites
  check (cardinality(juegos) <= 60 and cardinality(plataformas) <= 6);

-- 3) Privacidad de parceros: si el jugador no comparte, su lista de juegos y plataformas debe quedar vacía.
alter table public.gamers_perfiles drop constraint if exists gamers_perfiles_privacidad;
alter table public.gamers_perfiles add constraint gamers_perfiles_privacidad
  check (compartir or (cardinality(juegos) = 0 and cardinality(plataformas) = 0));

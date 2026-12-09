-- Hola Gamers · roles y comunidad real (Supabase)
-- Mismo proyecto y mismos usuarios que el resto de Hola Apps (auth.users). No toca la tabla "perfiles" de la suite.
-- Roles: miembro (por defecto, sin fila), admin y superadmin (uno solo, se asigna a mano; ver gamers-superadmin.sql).
-- Pégalo completo en SQL Editor y ejecútalo. Es seguro correrlo más de una vez.

-- 0) Funciones de apoyo en un esquema privado (no expuesto por la API).
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- 1) Roles. Sin fila = miembro. Solo hay un superadmin.
create table if not exists public.gamers_roles (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  rol            text not null check (rol in ('miembro', 'admin', 'superadmin')),
  actualizado_en timestamptz not null default now()
);
create unique index if not exists gamers_un_solo_superadmin on public.gamers_roles ((true)) where rol = 'superadmin';

create or replace function private.rol(uid uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select r.rol from public.gamers_roles r where r.user_id = uid), 'miembro')
$$;
create or replace function private.es_mod() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.rol((select auth.uid())) in ('admin', 'superadmin')
$$;
create or replace function private.es_super() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.rol((select auth.uid())) = 'superadmin'
$$;

-- 2) Perfiles públicos de Gamers (nombre que ven los demás).
create table if not exists public.gamers_perfiles (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  nombre    text not null check (char_length(nombre) between 3 and 20),
  bio       text check (char_length(bio) <= 120),
  ciudad    text,
  horario   text check (horario in ('noches', 'tardes', 'finde')),
  color     text check (color ~ '^#[0-9a-fA-F]{6}$'),
  creado_en timestamptz not null default now()
);

-- 3) Suspensiones (las crean admin y superadmin; un admin no puede suspender a otro admin).
create table if not exists public.gamers_suspensiones (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  por       uuid references auth.users (id) on delete set null,
  motivo    text check (char_length(motivo) <= 200),
  creado_en timestamptz not null default now()
);

-- Quien está suspendido no puede publicar, comentar ni reaccionar.
create or replace function private.activo() returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.gamers_suspensiones s where s.user_id = (select auth.uid()))
$$;

-- 4) Muro, foro y servidores.
create table if not exists public.gamers_posts (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  texto     text not null check (char_length(btrim(texto)) between 1 and 280),
  juego     text,
  creado_en timestamptz not null default now()
);
create table if not exists public.gamers_hilos (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  categoria text not null check (categoria in ('Guías', 'Ayuda técnica', 'Torneos', 'Off-topic')),
  titulo    text not null check (char_length(btrim(titulo)) between 6 and 80),
  cuerpo    text not null check (char_length(btrim(cuerpo)) between 1 and 500),
  fijado    boolean not null default false,
  creado_en timestamptz not null default now()
);
create table if not exists public.gamers_comentarios (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  post_id   uuid references public.gamers_posts (id) on delete cascade,
  hilo_id   uuid references public.gamers_hilos (id) on delete cascade,
  padre_id  uuid references public.gamers_comentarios (id) on delete cascade,
  texto     text not null check (char_length(btrim(texto)) between 1 and 280),
  creado_en timestamptz not null default now(),
  check ((post_id is not null)::int + (hilo_id is not null)::int = 1)
);
create table if not exists public.gamers_reacciones (
  post_id   uuid not null references public.gamers_posts (id) on delete cascade,
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo      text not null check (tipo in ('coin', 'star', 'mush')),
  primary key (post_id, user_id, tipo)
);
create table if not exists public.gamers_votos (
  hilo_id   uuid not null references public.gamers_hilos (id) on delete cascade,
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  valor     smallint not null check (valor in (-1, 1)),
  primary key (hilo_id, user_id)
);
create table if not exists public.gamers_servidores (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null check (char_length(btrim(nombre)) between 3 and 30),
  abreviatura text not null check (char_length(btrim(abreviatura)) between 1 and 3),
  orden       integer not null default 0,
  creado_en   timestamptz not null default now()
);
create table if not exists public.gamers_canales (
  id          uuid primary key default gen_random_uuid(),
  servidor_id uuid not null references public.gamers_servidores (id) on delete cascade,
  nombre      text not null check (char_length(btrim(nombre)) between 2 and 30),
  tipo        text not null check (tipo in ('texto', 'voz')),
  orden       integer not null default 0
);

-- Índices de las llaves foráneas
create index if not exists gamers_posts_user on public.gamers_posts (user_id);
create index if not exists gamers_posts_fecha on public.gamers_posts (creado_en desc);
create index if not exists gamers_hilos_user on public.gamers_hilos (user_id);
create index if not exists gamers_com_user on public.gamers_comentarios (user_id);
create index if not exists gamers_com_post on public.gamers_comentarios (post_id);
create index if not exists gamers_com_hilo on public.gamers_comentarios (hilo_id);
create index if not exists gamers_com_padre on public.gamers_comentarios (padre_id);
create index if not exists gamers_rx_user on public.gamers_reacciones (user_id);
create index if not exists gamers_votos_user on public.gamers_votos (user_id);
create index if not exists gamers_canales_srv on public.gamers_canales (servidor_id);
create index if not exists gamers_susp_por on public.gamers_suspensiones (por);

-- 5) Seguridad por filas
alter table public.gamers_roles        enable row level security;
alter table public.gamers_perfiles     enable row level security;
alter table public.gamers_suspensiones enable row level security;
alter table public.gamers_posts        enable row level security;
alter table public.gamers_hilos        enable row level security;
alter table public.gamers_comentarios  enable row level security;
alter table public.gamers_reacciones   enable row level security;
alter table public.gamers_votos        enable row level security;
alter table public.gamers_servidores   enable row level security;
alter table public.gamers_canales      enable row level security;

-- Roles: todos leen; solo el superadmin cambia, y solo entre miembro y admin (nunca a sí mismo ni a otro superadmin).
drop policy if exists "roles: leer" on public.gamers_roles;
drop policy if exists "roles: superadmin gestiona" on public.gamers_roles;
create policy "roles: leer" on public.gamers_roles for select to authenticated using (true);
create policy "roles: superadmin gestiona" on public.gamers_roles for all to authenticated
  using (private.es_super() and rol <> 'superadmin' and user_id <> (select auth.uid()))
  with check (private.es_super() and rol in ('miembro', 'admin') and user_id <> (select auth.uid()));

-- Perfiles: todos leen; cada quien crea y edita el suyo.
drop policy if exists "perfiles: leer" on public.gamers_perfiles;
drop policy if exists "perfiles: crear el propio" on public.gamers_perfiles;
drop policy if exists "perfiles: editar el propio" on public.gamers_perfiles;
create policy "perfiles: leer" on public.gamers_perfiles for select to authenticated using (true);
create policy "perfiles: crear el propio" on public.gamers_perfiles for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "perfiles: editar el propio" on public.gamers_perfiles for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Suspensiones: las ve el afectado y quien modera.
drop policy if exists "susp: leer" on public.gamers_suspensiones;
drop policy if exists "susp: crear" on public.gamers_suspensiones;
drop policy if exists "susp: quitar" on public.gamers_suspensiones;
create policy "susp: leer" on public.gamers_suspensiones for select to authenticated
  using ((select auth.uid()) = user_id or private.es_mod());
create policy "susp: crear" on public.gamers_suspensiones for insert to authenticated
  with check (private.es_mod() and user_id <> (select auth.uid()) and private.rol(user_id) <> 'superadmin'
              and (private.rol(user_id) = 'miembro' or private.es_super()));
create policy "susp: quitar" on public.gamers_suspensiones for delete to authenticated
  using (private.es_mod() and (private.rol(user_id) = 'miembro' or private.es_super()));

-- Muro
drop policy if exists "posts: leer" on public.gamers_posts;
drop policy if exists "posts: publicar" on public.gamers_posts;
drop policy if exists "posts: borrar" on public.gamers_posts;
create policy "posts: leer" on public.gamers_posts for select to authenticated using (true);
create policy "posts: publicar" on public.gamers_posts for insert to authenticated
  with check ((select auth.uid()) = user_id and private.activo());
create policy "posts: borrar" on public.gamers_posts for delete to authenticated
  using ((select auth.uid()) = user_id or private.es_mod());

-- Foro (solo quien modera puede fijar hilos)
drop policy if exists "hilos: leer" on public.gamers_hilos;
drop policy if exists "hilos: crear" on public.gamers_hilos;
drop policy if exists "hilos: fijar" on public.gamers_hilos;
drop policy if exists "hilos: borrar" on public.gamers_hilos;
create policy "hilos: leer" on public.gamers_hilos for select to authenticated using (true);
create policy "hilos: crear" on public.gamers_hilos for insert to authenticated
  with check ((select auth.uid()) = user_id and private.activo() and fijado = false);
create policy "hilos: fijar" on public.gamers_hilos for update to authenticated
  using (private.es_mod()) with check (private.es_mod());
create policy "hilos: borrar" on public.gamers_hilos for delete to authenticated
  using ((select auth.uid()) = user_id or private.es_mod());

-- Comentarios
drop policy if exists "comentarios: leer" on public.gamers_comentarios;
drop policy if exists "comentarios: crear" on public.gamers_comentarios;
drop policy if exists "comentarios: borrar" on public.gamers_comentarios;
create policy "comentarios: leer" on public.gamers_comentarios for select to authenticated using (true);
create policy "comentarios: crear" on public.gamers_comentarios for insert to authenticated
  with check ((select auth.uid()) = user_id and private.activo());
create policy "comentarios: borrar" on public.gamers_comentarios for delete to authenticated
  using ((select auth.uid()) = user_id or private.es_mod());

-- Reacciones y votos: cada quien maneja los suyos.
drop policy if exists "reacciones: leer" on public.gamers_reacciones;
drop policy if exists "reacciones: poner" on public.gamers_reacciones;
drop policy if exists "reacciones: quitar" on public.gamers_reacciones;
create policy "reacciones: leer" on public.gamers_reacciones for select to authenticated using (true);
create policy "reacciones: poner" on public.gamers_reacciones for insert to authenticated
  with check ((select auth.uid()) = user_id and private.activo());
create policy "reacciones: quitar" on public.gamers_reacciones for delete to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "votos: leer" on public.gamers_votos;
drop policy if exists "votos: poner" on public.gamers_votos;
drop policy if exists "votos: cambiar" on public.gamers_votos;
drop policy if exists "votos: quitar" on public.gamers_votos;
create policy "votos: leer" on public.gamers_votos for select to authenticated using (true);
create policy "votos: poner" on public.gamers_votos for insert to authenticated
  with check ((select auth.uid()) = user_id and private.activo());
create policy "votos: cambiar" on public.gamers_votos for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "votos: quitar" on public.gamers_votos for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Servidores y canales: todos leen; solo admin y superadmin crean, editan y borran.
drop policy if exists "servidores: leer" on public.gamers_servidores;
drop policy if exists "servidores: gestionar" on public.gamers_servidores;
drop policy if exists "canales: leer" on public.gamers_canales;
drop policy if exists "canales: gestionar" on public.gamers_canales;
create policy "servidores: leer" on public.gamers_servidores for select to authenticated using (true);
create policy "servidores: gestionar" on public.gamers_servidores for all to authenticated
  using (private.es_mod()) with check (private.es_mod());
create policy "canales: leer" on public.gamers_canales for select to authenticated using (true);
create policy "canales: gestionar" on public.gamers_canales for all to authenticated
  using (private.es_mod()) with check (private.es_mod());

grant execute on all functions in schema private to authenticated;

-- 6) Servidores iniciales (solo si aún no hay ninguno).
do $$
declare s1 uuid; s2 uuid; s3 uuid;
begin
  if not exists (select 1 from public.gamers_servidores) then
    insert into public.gamers_servidores (nombre, abreviatura, orden) values ('Reino Pixel', 'RP', 1) returning id into s1;
    insert into public.gamers_servidores (nombre, abreviatura, orden) values ('Kart Parceros', 'KP', 2) returning id into s2;
    insert into public.gamers_servidores (nombre, abreviatura, orden) values ('Aldeanos Cozy', 'AC', 3) returning id into s3;
    insert into public.gamers_canales (servidor_id, nombre, tipo, orden) values
      (s1, 'bienvenida', 'texto', 1), (s1, 'general', 'texto', 2), (s1, 'memes', 'texto', 3), (s1, 'busco-equipo', 'texto', 4),
      (s1, 'Sala Tubería', 'voz', 5), (s1, 'Sala Castillo', 'voz', 6),
      (s2, 'general-kart', 'texto', 1), (s2, 'torneos', 'texto', 2), (s2, 'Pista Arcoíris', 'voz', 3),
      (s3, 'cultivos', 'texto', 1), (s3, 'construcciones', 'texto', 2), (s3, 'Fogata', 'voz', 3);
  end if;
end $$;

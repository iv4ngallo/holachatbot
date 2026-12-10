-- AgendIA: negocios y turnos reales (reemplaza la demo local). Idempotente.
-- Ejecutar en el SQL Editor de Supabase (proyecto holaapps) ANTES de publicar la app.
-- Rol de proveedor = ser dueño de un negocio. Rol de cliente = cualquier usuario con sesión.

create table if not exists public.agendia_negocios (
  id         text primary key check (id ~ '^[a-z0-9-]{3,80}$'),
  dueno      uuid not null references auth.users (id) on delete cascade,
  nombre     text not null check (char_length(nombre) between 2 and 80),
  cat        text not null check (cat in ('barberia','domicilio','belleza','unas','estetica','spa')),
  modo       text not null default 'local' check (modo in ('local','domicilio','ambos')),
  ciudad     text not null,
  barrio     text not null default '',
  direccion  text not null default '',
  -- { staff:[{id,nombre,color}], servicios:[{id,nombre,dur,precio,oculto?}], horario:[7 x [ini,fin]|null], ajustes:{buffer,anticipacion} }
  config     jsonb not null default '{}'::jsonb check (jsonb_typeof(config) = 'object' and length(config::text) <= 20000),
  activo     boolean not null default true,
  creado_en  timestamptz not null default now()
);
create index if not exists agendia_negocios_dueno on public.agendia_negocios (dueno);
create index if not exists agendia_negocios_ciudad on public.agendia_negocios (ciudad) where activo;

create table if not exists public.agendia_turnos (
  id             uuid primary key default gen_random_uuid(),
  negocio_id     text not null references public.agendia_negocios (id) on delete cascade,
  cliente_id     uuid references auth.users (id) on delete set null,
  tipo           text not null default 'reserva' check (tipo in ('reserva','bloqueo')),
  dk             date not null,
  ini            int  not null check (ini between 0 and 1439),
  dur            int  not null check (dur between 5 and 600),
  staff          text not null,
  servicio       text,
  precio         int  not null default 0 check (precio >= 0),
  cliente_nombre text not null default '',
  tel            text not null default '',
  dir            text not null default '',
  nota           text not null default '',
  origen         text not null default 'agendia' check (origen in ('agendia','panel','google')),
  estado         text not null default 'confirmado' check (estado in ('confirmado','cancelado')),
  gcal_id        text,
  creado_en      timestamptz not null default now()
);
create index if not exists agendia_turnos_negocio_dk on public.agendia_turnos (negocio_id, dk) where estado = 'confirmado';
create index if not exists agendia_turnos_cliente on public.agendia_turnos (cliente_id, dk);

alter table public.agendia_negocios enable row level security;
alter table public.agendia_turnos   enable row level security;

-- Negocios: el directorio es público; solo el dueño crea, edita y borra.
drop policy if exists "agendia negocios: ver activos o propios" on public.agendia_negocios;
drop policy if exists "agendia negocios: crear propio"          on public.agendia_negocios;
drop policy if exists "agendia negocios: editar propio"         on public.agendia_negocios;
drop policy if exists "agendia negocios: borrar propio"         on public.agendia_negocios;
create policy "agendia negocios: ver activos o propios" on public.agendia_negocios
  for select to anon, authenticated using (activo or (select auth.uid()) = dueno);
create policy "agendia negocios: crear propio" on public.agendia_negocios
  for insert to authenticated with check ((select auth.uid()) = dueno);
create policy "agendia negocios: editar propio" on public.agendia_negocios
  for update to authenticated
  using ((select auth.uid()) = dueno) with check ((select auth.uid()) = dueno);
create policy "agendia negocios: borrar propio" on public.agendia_negocios
  for delete to authenticated using ((select auth.uid()) = dueno);

-- Turnos: el cliente ve los suyos; el dueño ve los de su negocio. Crear y cancelar pasan por funciones (abajo).
drop policy if exists "agendia turnos: ver propios o de mi negocio" on public.agendia_turnos;
create policy "agendia turnos: ver propios o de mi negocio" on public.agendia_turnos
  for select to authenticated using (
    (select auth.uid()) = cliente_id
    or exists (select 1 from public.agendia_negocios n where n.id = negocio_id and n.dueno = (select auth.uid()))
  );

-- Choque de horario: el mismo profesional no puede tener dos turnos confirmados que se pisen.
create or replace function public.agendia_hay_choque(p_negocio text, p_dk date, p_staff text, p_ini int, p_dur int, p_excluir uuid default null)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from agendia_turnos t
    where t.negocio_id = p_negocio and t.dk = p_dk and t.staff = p_staff and t.estado = 'confirmado'
      and (p_excluir is null or t.id <> p_excluir)
      and t.ini < p_ini + p_dur and p_ini < t.ini + t.dur
  );
$$;

-- Reservar: el cliente (o el dueño, para turnos manuales y bloqueos). Serializa por negocio para evitar doble reserva.
create or replace function public.agendia_reservar(
  p_negocio text, p_dk date, p_ini int, p_dur int, p_staff text, p_servicio text, p_precio int,
  p_cliente_nombre text, p_tel text default '', p_dir text default '', p_nota text default '',
  p_tipo text default 'reserva'
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_es_dueno boolean; v_id uuid;
begin
  if v_uid is null then raise exception 'sesion_requerida'; end if;
  select (n.dueno = v_uid) into v_es_dueno from agendia_negocios n where n.id = p_negocio and (n.activo or n.dueno = v_uid);
  if v_es_dueno is null then raise exception 'negocio_no_existe'; end if;
  if p_tipo = 'bloqueo' and not v_es_dueno then raise exception 'solo_el_dueno_bloquea'; end if;
  if p_dk < current_date then raise exception 'fecha_pasada'; end if;
  perform pg_advisory_xact_lock(hashtext('agendia:' || p_negocio));
  if agendia_hay_choque(p_negocio, p_dk, p_staff, p_ini, p_dur) then raise exception 'horario_ocupado'; end if;
  insert into agendia_turnos (negocio_id, cliente_id, tipo, dk, ini, dur, staff, servicio, precio, cliente_nombre, tel, dir, nota, origen)
  values (p_negocio, case when v_es_dueno then null else v_uid end, p_tipo, p_dk, p_ini, p_dur, p_staff, p_servicio,
          greatest(coalesce(p_precio,0),0), left(coalesce(p_cliente_nombre,''),80), left(coalesce(p_tel,''),30),
          left(coalesce(p_dir,''),200), left(coalesce(p_nota,''),300), case when v_es_dueno then 'panel' else 'agendia' end)
  returning id into v_id;
  return v_id;
end $$;

-- Cancelar: el cliente su turno, o el dueño cualquiera de su negocio (también quita bloqueos).
create or replace function public.agendia_cancelar(p_turno uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  update agendia_turnos t set estado = 'cancelado'
  where t.id = p_turno and t.estado = 'confirmado'
    and (t.cliente_id = v_uid or exists (select 1 from agendia_negocios n where n.id = t.negocio_id and n.dueno = v_uid));
  if not found then raise exception 'turno_no_encontrado'; end if;
end $$;

-- Ocupación pública (sin datos personales): para mostrar horarios libres a cualquier visitante.
create or replace function public.agendia_ocupado(p_negocio text, p_desde date, p_hasta date)
returns table (dk date, ini int, dur int, staff text)
language sql stable security definer set search_path = public as $$
  select t.dk, t.ini, t.dur, t.staff from agendia_turnos t
  join agendia_negocios n on n.id = t.negocio_id and n.activo
  where t.negocio_id = p_negocio and t.estado = 'confirmado' and t.dk between p_desde and least(p_hasta, p_desde + 60);
$$;

revoke all on function public.agendia_hay_choque(text, date, text, int, int, uuid) from public, anon, authenticated;
revoke all on function public.agendia_reservar(text, date, int, int, text, text, int, text, text, text, text, text) from public, anon;
revoke all on function public.agendia_cancelar(uuid) from public, anon;
grant execute on function public.agendia_reservar(text, date, int, int, text, text, int, text, text, text, text, text) to authenticated;
grant execute on function public.agendia_cancelar(uuid) to authenticated;
grant execute on function public.agendia_ocupado(text, date, date) to anon, authenticated;

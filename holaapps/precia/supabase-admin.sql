-- PrecIA · base central de productos y precios. Seguro de correr más de una vez.
-- Lee cualquier usuario con sesión; escribe solo el superadmin (private.es_super(), el mismo rol de Hola Apps) y solo en estas dos tablas.
alter table public.precia_productos add column if not exists activo boolean not null default true;
alter table public.precia_productos add column if not exists actualizado_en timestamptz not null default now();

create table if not exists public.precia_precios (
  id           bigint generated always as identity primary key,
  producto_key text not null references public.precia_productos(key) on delete cascade,
  cantidad     numeric not null check (cantidad > 0),
  unidad       text not null check (unidad in ('kg', 'g', 'L', 'ml', 'und')),
  precio       integer not null check (precio > 0),
  marca        text check (length(marca) <= 60),
  tienda       text check (length(tienda) <= 60),
  fecha        timestamptz not null default now(),
  unique (producto_key, fecha, cantidad, unidad, precio)
);
create index if not exists precia_precios_reciente on public.precia_precios (producto_key, fecha desc);
alter table public.precia_precios enable row level security;
revoke all on public.precia_precios from anon, authenticated;
grant select, insert, delete on public.precia_precios to authenticated;

drop policy if exists "precios centrales: leer" on public.precia_precios;
create policy "precios centrales: leer" on public.precia_precios for select to authenticated using (true);
drop policy if exists "precios centrales: agrega superadmin" on public.precia_precios;
create policy "precios centrales: agrega superadmin" on public.precia_precios for insert to authenticated with check ((select private.es_super()));
drop policy if exists "precios centrales: borra superadmin" on public.precia_precios;
create policy "precios centrales: borra superadmin" on public.precia_precios for delete to authenticated using ((select private.es_super()));

-- Los productos se archivan, no se borran: borrar uno arrastraría sus ofertas e historial.
drop policy if exists "productos centrales: crea superadmin" on public.precia_productos;
create policy "productos centrales: crea superadmin" on public.precia_productos for insert to authenticated with check ((select private.es_super()));
drop policy if exists "productos centrales: edita superadmin" on public.precia_productos;
create policy "productos centrales: edita superadmin" on public.precia_productos for update to authenticated using ((select private.es_super())) with check ((select private.es_super()));

-- Marca y tienda de un precio se pueden corregir (solo esas columnas y solo el superadmin).
grant update (marca, tienda) on public.precia_precios to authenticated;
drop policy if exists "precios centrales: corrige superadmin" on public.precia_precios;
create policy "precios centrales: corrige superadmin" on public.precia_precios for update to authenticated using ((select private.es_super())) with check ((select private.es_super()));

-- Dos marcas pueden costar lo mismo el mismo día: la identidad de un precio incluye marca y tienda.
alter table public.precia_precios drop constraint if exists precia_precios_producto_key_fecha_cantidad_unidad_precio_key;
create unique index if not exists precia_precios_unico on public.precia_precios (producto_key, fecha, cantidad, unidad, precio, coalesce(marca, ''), coalesce(tienda, ''));

-- Productos de tienda que el superadmin descartó en «Por aprobar» (no eran el mismo producto).
create table if not exists public.precia_descartes (
  id                  bigint generated always as identity primary key,
  producto_key        text not null references public.precia_productos(key) on delete cascade,
  cadena_id           text not null references public.precia_cadenas(id) on delete cascade,
  producto_encontrado text not null,
  creado_en           timestamptz not null default now(),
  unique (producto_key, cadena_id, producto_encontrado)
);
alter table public.precia_descartes enable row level security;
revoke all on public.precia_descartes from anon, authenticated;
grant select, insert, delete on public.precia_descartes to authenticated;
drop policy if exists "descartes: superadmin" on public.precia_descartes;
create policy "descartes: superadmin" on public.precia_descartes for all to authenticated using ((select private.es_super())) with check ((select private.es_super()));

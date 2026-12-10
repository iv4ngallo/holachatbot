-- Hola Gamers · vista previa de enlaces en el muro. Guarda los metadatos del primer enlace de cada publicación.
-- Seguro de correr más de una vez.
alter table public.gamers_posts
  add column if not exists enlace jsonb
  check (enlace is null or (jsonb_typeof(enlace) = 'object' and pg_column_size(enlace) < 6000));

-- Hola Gamers: horas jugadas visibles para otros parceros, con interruptor de privacidad.
-- Idempotente. Ejecutar en el SQL Editor de Supabase (proyecto holaapps) ANTES de publicar la app.

alter table public.gamers_perfiles
  add column if not exists horas_visibles boolean not null default true,
  add column if not exists minutos jsonb not null default '{}'::jsonb;

-- minutos: { "<juego tal como va en juegos>": minutos_jugados }. Solo se guardan si el usuario
-- comparte su lista Y dejó las horas visibles; en cualquier otro caso debe quedar vacío.
alter table public.gamers_perfiles drop constraint if exists gamers_perfiles_horas;
alter table public.gamers_perfiles add constraint gamers_perfiles_horas check (
  jsonb_typeof(minutos) = 'object'
  and length(minutos::text) <= 8000
  and (minutos = '{}'::jsonb or (compartir and horas_visibles))
);

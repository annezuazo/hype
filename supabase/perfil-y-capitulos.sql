-- HYPE · Foto de perfil y «Por dónde vas»
-- Pégalo entero en Supabase → SQL Editor → New query → Run. Se puede ejecutar más de una vez.

-- 1) Foto de perfil (una imagen pequeña, de unos 20 KB, guardada como texto)
alter table public.public_profiles add column if not exists avatar text;
alter table public.public_profiles drop constraint if exists avatar_pequena;
alter table public.public_profiles add constraint avatar_pequena
  check (avatar is null or (avatar like 'data:image/jpeg;base64,%' and length(avatar) < 150000));

-- 2) Por dónde vas en cada serie (temporada y último capítulo visto). Solo lo ves tú.
create table if not exists public.progress (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tmdb_id     integer not null,
  season      integer not null check (season >= 1),
  episode     integer not null check (episode >= 0),
  updated_at  timestamptz not null default now(),
  primary key (user_id, tmdb_id)
);

alter table public.progress enable row level security;
drop policy if exists "mi progreso" on public.progress;
create policy "mi progreso" on public.progress for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.progress to authenticated;

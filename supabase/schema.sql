-- ════════════════════════════════════════════════════════════════════
--  HYPE · base de datos
--  Supabase → SQL Editor → New query → pega TODO esto → Run
--  (Si avisa de "destructive operations", es por los "drop policy if exists": confirma.)
--  Se puede ejecutar varias veces sin romper nada.
-- ════════════════════════════════════════════════════════════════════

-- Perfil de cada persona: sus plataformas
create table if not exists public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  platforms       integer[] not null default '{}',
  platform_names  jsonb     not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- Radar: lo que le da hype a cada persona
create table if not exists public.radar (
  user_id     uuid    not null default auth.uid() references auth.users (id) on delete cascade,
  tmdb_id     integer not null,
  media_type  text    not null check (media_type in ('movie', 'tv')),
  title       text    not null,
  year        text,
  poster      text,
  seen        integer[] not null default '{}',   -- plataformas donde estaba la última vez
  added_at    timestamptz not null default now(),
  checked_at  timestamptz,
  primary key (user_id, media_type, tmdb_id)
);

-- Móviles que reciben avisos (una fila por móvil)
create table if not exists public.push_subscriptions (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  created_at  timestamptz not null default now()
);

create index if not exists radar_user_idx on public.radar (user_id);
create index if not exists push_user_idx on public.push_subscriptions (user_id);

-- ─── Seguridad: cada persona solo ve y toca SUS datos ───────────────────────
alter table public.profiles           enable row level security;
alter table public.radar              enable row level security;
alter table public.push_subscriptions enable row level security;

drop policy if exists "perfil propio" on public.profiles;
create policy "perfil propio" on public.profiles for all to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "radar propio" on public.radar;
create policy "radar propio" on public.radar for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "avisos propios" on public.push_subscriptions;
create policy "avisos propios" on public.push_subscriptions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ─── Permisos (obligatorio en proyectos creados desde mayo de 2026) ─────────
-- La app (usuarios con sesión) y el servidor de Vercel (service_role) necesitan permiso explícito.
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on public.profiles, public.radar, public.push_subscriptions to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

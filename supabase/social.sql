-- ════════════════════════════════════════════════════════════════════
--  HYPE · parte social (vistos, opiniones, amigos, match)
--  Supabase → SQL Editor → New query → pega TODO esto → Run
--  Ejecuta antes schema.sql. Se puede ejecutar varias veces.
-- ════════════════════════════════════════════════════════════════════

-- Nombre que ven los demás (lo eliges tú en la app)
create table if not exists public.public_profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 2 and 30),
  hue         integer not null default 20,
  created_at  timestamptz not null default now()
);

-- Lo que has visto. Si le pones nota, es tu opinión y la ven los demás.
create table if not exists public.watched (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tmdb_id     integer not null,
  media_type  text not null check (media_type in ('movie', 'tv')),
  title       text not null,
  year        text,
  poster      text,
  minutes     integer not null default 0,
  genres      integer[] not null default '{}',
  rating      smallint check (rating between 1 and 5),
  reactions   text[] not null default '{}',
  body        text check (char_length(body) <= 600),
  spoiler     boolean not null default false,
  watched_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, media_type, tmdb_id)
);
create index if not exists watched_title_idx on public.watched (media_type, tmdb_id) where rating is not null;

create table if not exists public.review_likes (
  watched_id  bigint not null references public.watched (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  primary key (watched_id, user_id)
);

create table if not exists public.follows (
  follower    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  followee    uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower, followee),
  check (follower <> followee)
);

alter table public.public_profiles enable row level security;
alter table public.watched         enable row level security;
alter table public.review_likes    enable row level security;
alter table public.follows         enable row level security;

-- Perfiles públicos: todos (con cuenta) los ven; cada uno edita el suyo
drop policy if exists "ver perfiles" on public.public_profiles;
create policy "ver perfiles" on public.public_profiles for select to authenticated using (true);
drop policy if exists "mi perfil publico" on public.public_profiles;
create policy "mi perfil publico" on public.public_profiles for all to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Vistos: los tuyos todos; de los demás, solo los que tienen opinión
drop policy if exists "ver vistos" on public.watched;
create policy "ver vistos" on public.watched for select to authenticated
  using ((select auth.uid()) = user_id or rating is not null);
drop policy if exists "mis vistos" on public.watched;
create policy "mis vistos" on public.watched for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "ver likes" on public.review_likes;
create policy "ver likes" on public.review_likes for select to authenticated using (true);
drop policy if exists "mis likes" on public.review_likes;
create policy "mis likes" on public.review_likes for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "ver follows" on public.follows;
create policy "ver follows" on public.follows for select to authenticated
  using ((select auth.uid()) in (follower, followee));
drop policy if exists "mis follows" on public.follows;
create policy "mis follows" on public.follows for all to authenticated
  using ((select auth.uid()) = follower) with check ((select auth.uid()) = follower);

-- ─── Tu match: gente con gustos parecidos ────────────────────────────────────
-- Cuenta títulos que os han gustado a los dos (4-5 llamas) y títulos que tenéis a la vez en el radar.
create or replace function public.match_candidates()
returns table (user_id uuid, name text, hue integer, score integer, shared jsonb)
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() as id),
  liked as (
    select w.user_id, w.media_type, w.tmdb_id, w.title, w.poster
    from watched w where w.rating >= 4
  ),
  mine_liked as (select media_type, tmdb_id from liked where user_id = (select id from me)),
  mine_radar as (select media_type, tmdb_id from radar where user_id = (select id from me)),
  hits as (
    select l.user_id, l.media_type, l.tmdb_id, l.title, l.poster, 2 as pts
      from liked l join mine_liked m using (media_type, tmdb_id)
    union all
    select r.user_id, r.media_type, r.tmdb_id, r.title, r.poster, 1
      from radar r join mine_radar m using (media_type, tmdb_id)
  )
  select h.user_id, p.name, p.hue, sum(h.pts)::int as score,
         jsonb_agg(distinct jsonb_build_object('title', h.title, 'poster', h.poster)) as shared
  from hits h join public_profiles p on p.id = h.user_id
  where h.user_id <> (select id from me)
  group by h.user_id, p.name, p.hue
  order by score desc
  limit 10;
$$;

-- ─── Planes: lo que tienes en el radar y también tus amigos ─────────────────
create or replace function public.friends_plans()
returns table (tmdb_id integer, media_type text, title text, poster text, friends text[])
language sql stable security definer set search_path = public as $$
  select r.tmdb_id, r.media_type, max(r.title), max(r.poster), array_agg(distinct p.name)
  from radar mine
  join follows f on f.follower = auth.uid()
  join radar r on r.user_id = f.followee and r.tmdb_id = mine.tmdb_id and r.media_type = mine.media_type
  join public_profiles p on p.id = r.user_id
  where mine.user_id = auth.uid()
  group by r.tmdb_id, r.media_type
  limit 10;
$$;

revoke all on function public.match_candidates() from public, anon;
revoke all on function public.friends_plans() from public, anon;
grant execute on function public.match_candidates() to authenticated;
grant execute on function public.friends_plans() to authenticated;

-- ─── Permisos ───────────────────────────────────────────────────────────────
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on public.public_profiles, public.watched, public.review_likes, public.follows to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

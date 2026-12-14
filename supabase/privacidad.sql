-- ════════════════════════════════════════════════════════════════════
--  HYPE · perfil público o privado (+ arreglo de «¿La vemos juntos?»)
--  Supabase → SQL Editor → New query → pega TODO esto → Run
--  Se puede ejecutar varias veces. Necesita social.sql, listas.sql y amigos-y-planes.sql.
-- ════════════════════════════════════════════════════════════════════

-- 1) Cada perfil empieza público
alter table public.public_profiles add column if not exists is_private boolean not null default false;

-- 2) Solicitudes para seguir a un perfil privado
create table if not exists public.follow_requests (
  from_user   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  to_user     uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (from_user, to_user),
  check (from_user <> to_user)
);
create index if not exists follow_requests_to_idx on public.follow_requests (to_user);
alter table public.follow_requests enable row level security;

-- ¿Es privado? ¿Puedo ver lo suyo?
create or replace function public.is_private(u uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_private from public_profiles where id = u), false);
$$;
create or replace function public.can_see(u uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select u = auth.uid()
      or not public.is_private(u)
      or exists (select 1 from follows where follower = auth.uid() and followee = u);
$$;

drop policy if exists "ver mis solicitudes" on public.follow_requests;
create policy "ver mis solicitudes" on public.follow_requests for select to authenticated
  using ((select auth.uid()) in (from_user, to_user));
drop policy if exists "pedir seguir" on public.follow_requests;
create policy "pedir seguir" on public.follow_requests for insert to authenticated
  with check ((select auth.uid()) = from_user and public.is_private(to_user));
drop policy if exists "quitar solicitud" on public.follow_requests;
create policy "quitar solicitud" on public.follow_requests for delete to authenticated
  using ((select auth.uid()) in (from_user, to_user));
grant select, insert, delete on public.follow_requests to authenticated;

-- 3) Seguir: solo directo a perfiles públicos (a los privados, con solicitud)
drop policy if exists "mis follows" on public.follows;
drop policy if exists "seguir" on public.follows;
create policy "seguir" on public.follows for insert to authenticated
  with check ((select auth.uid()) = follower and not public.is_private(followee));
drop policy if exists "dejar de seguir" on public.follows;
create policy "dejar de seguir" on public.follows for delete to authenticated
  using ((select auth.uid()) in (follower, followee));

-- 4) Lo que ve cada uno: si es público, todo el mundo; si es privado, solo quien le sigue
drop policy if exists "ver vistos" on public.watched;
create policy "ver vistos" on public.watched for select to authenticated
  using ((select auth.uid()) = user_id or public.can_see(user_id));

-- 5) Opiniones de una peli: las de perfiles privados salen sin nombre («Alguien de HYPE»)
create or replace function public.title_reviews(t integer, mt text)
returns table (id bigint, user_id uuid, rating smallint, reactions text[], body text, spoiler boolean, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select w.id, case when public.can_see(w.user_id) then w.user_id else null end,
         w.rating, w.reactions, w.body, w.spoiler, w.updated_at
  from watched w
  where w.tmdb_id = t and w.media_type = mt and w.rating is not null
  order by w.updated_at desc
  limit 60;
$$;

-- 6) Aceptar una solicitud (os seguís a la vez no: te sigue a ti)
create or replace function public.accept_follow(requester uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  delete from follow_requests where from_user = requester and to_user = auth.uid();
  if not found then return false; end if;
  insert into follows (follower, followee) values (requester, auth.uid()) on conflict do nothing;
  return true;
end $$;

-- 7) Cambiar a público o privado (al pasar a público, las solicitudes se aceptan solas)
create or replace function public.set_private(p boolean)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public_profiles set is_private = p where id = auth.uid();
  if not p then
    insert into follows (follower, followee) select from_user, to_user from follow_requests where to_user = auth.uid() on conflict do nothing;
    delete from follow_requests where to_user = auth.uid();
  end if;
  return p;
end $$;

-- 8) «¿La vemos juntos?»: si ya tenéis una lista juntas, va ahí (no crea otra)
create or replace function public.answer_plan(p bigint, yes boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare r plans; k text; lid uuid; n text;
begin
  select * into r from plans where id = p and to_user = auth.uid();
  if not found then return null; end if;
  update plans set status = case when yes then 'si' else 'no' end, answered_at = now() where id = p;
  if not yes then return null; end if;
  k := least(r.from_user::text, r.to_user::text) || ':' || greatest(r.from_user::text, r.to_user::text);
  -- La lista que ya compartís: primero la de las dos solas, luego la más reciente
  select l.id into lid from lists l
  where exists (select 1 from list_members m where m.list_id = l.id and m.user_id = r.from_user)
    and exists (select 1 from list_members m where m.list_id = l.id and m.user_id = r.to_user)
  order by (select count(*) from list_members m where m.list_id = l.id), (l.pair = k) desc nulls last, l.created_at desc
  limit 1;
  if lid is null then
    n := left(coalesce((select name from public_profiles where id = r.from_user), 'Tú') || ' y ' || coalesce((select name from public_profiles where id = r.to_user), 'yo'), 40);
    insert into lists (owner, name, pair) values (r.to_user, n, k) returning id into lid;
    insert into list_members (list_id, user_id) values (lid, r.from_user), (lid, r.to_user) on conflict do nothing;
  end if;
  insert into list_items (list_id, tmdb_id, media_type, title, poster, added_by)
    values (lid, r.tmdb_id, r.media_type, r.title, r.poster, r.from_user) on conflict do nothing;
  update plans set list_id = lid where id = p;
  return lid;
end $$;

revoke all on function public.is_private(uuid), public.can_see(uuid), public.title_reviews(integer, text), public.accept_follow(uuid), public.set_private(boolean), public.answer_plan(bigint, boolean) from public, anon;
grant execute on function public.is_private(uuid), public.can_see(uuid), public.title_reviews(integer, text), public.accept_follow(uuid), public.set_private(boolean), public.answer_plan(bigint, boolean) to authenticated;

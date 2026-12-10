-- HYPE · Invitar amigos, «¿La vemos juntos?» y añadir gente a las listas
-- Pégalo DESPUÉS de listas.sql: Supabase → SQL Editor → New query → Run. Se puede ejecutar más de una vez.

-- 1) Abrir el enlace de invitación de alguien: os seguís los dos
create or replace function public.accept_invite(inviter uuid)
returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or inviter is null or inviter = auth.uid() then return null; end if;
  if not exists (select 1 from auth.users where id = inviter) then return null; end if;
  insert into follows (follower, followee) values (auth.uid(), inviter), (inviter, auth.uid()) on conflict do nothing;
  return coalesce((select name from public_profiles where id = inviter), 'tu amigo');
end $$;

-- 2) Meter a alguien en una lista en la que tú ya estás
create or replace function public.add_list_member(l uuid, u uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_list_member(l) then return false; end if;
  if not exists (select 1 from auth.users where id = u) then return false; end if;
  insert into list_members (list_id, user_id) values (l, u) on conflict do nothing;
  return true;
end $$;

-- 3) «¿La vemos juntos?»
alter table public.lists add column if not exists pair text unique;

create table if not exists public.plans (
  id           bigint generated always as identity primary key,
  from_user    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  to_user      uuid not null references auth.users (id) on delete cascade,
  tmdb_id      integer not null,
  media_type   text not null check (media_type in ('movie', 'tv')),
  title        text not null,
  poster       text,
  status       text not null default 'pendiente' check (status in ('pendiente', 'si', 'no')),
  list_id      uuid references public.lists (id) on delete set null,
  created_at   timestamptz not null default now(),
  answered_at  timestamptz,
  check (from_user <> to_user)
);
create index if not exists plans_to_user on public.plans (to_user, created_at desc);
create index if not exists plans_from_user on public.plans (from_user, created_at desc);

alter table public.plans enable row level security;
drop policy if exists "ver mis planes" on public.plans;
create policy "ver mis planes" on public.plans for select to authenticated using ((select auth.uid()) in (from_user, to_user));
drop policy if exists "proponer planes" on public.plans;
create policy "proponer planes" on public.plans for insert to authenticated with check ((select auth.uid()) = from_user);
drop policy if exists "borrar mis planes" on public.plans;
create policy "borrar mis planes" on public.plans for delete to authenticated using ((select auth.uid()) = from_user);

-- Contestar: si te apuntas, se añade a la lista que compartís los dos (se crea si no existe)
create or replace function public.answer_plan(p bigint, yes boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare r plans; k text; lid uuid; n text;
begin
  select * into r from plans where id = p and to_user = auth.uid();
  if not found then return null; end if;
  update plans set status = case when yes then 'si' else 'no' end, answered_at = now() where id = p;
  if not yes then return null; end if;
  k := least(r.from_user::text, r.to_user::text) || ':' || greatest(r.from_user::text, r.to_user::text);
  select id into lid from lists where pair = k;
  if lid is null then
    n := left(coalesce((select name from public_profiles where id = r.from_user), 'Tú') || ' y ' || coalesce((select name from public_profiles where id = r.to_user), 'yo'), 40);
    insert into lists (owner, name, pair) values (r.to_user, n, k) returning id into lid;
  end if;
  insert into list_members (list_id, user_id) values (lid, r.from_user), (lid, r.to_user) on conflict do nothing;
  insert into list_items (list_id, tmdb_id, media_type, title, poster, added_by)
    values (lid, r.tmdb_id, r.media_type, r.title, r.poster, r.from_user) on conflict do nothing;
  update plans set list_id = lid where id = p;
  return lid;
end $$;

grant select, insert, delete on public.plans to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.accept_invite(uuid), public.add_list_member(uuid, uuid), public.answer_plan(bigint, boolean) to authenticated;
revoke execute on function public.accept_invite(uuid), public.add_list_member(uuid, uuid), public.answer_plan(bigint, boolean) from anon;

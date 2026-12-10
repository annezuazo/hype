-- HYPE · Listas compartidas
-- Pégalo entero en Supabase → SQL Editor → New query → Run. Se puede ejecutar más de una vez.

create table if not exists public.lists (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 40),
  created_at  timestamptz not null default now()
);

create table if not exists public.list_members (
  list_id     uuid not null references public.lists (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  joined_at   timestamptz not null default now(),
  primary key (list_id, user_id)
);

create table if not exists public.list_items (
  id          bigint generated always as identity primary key,
  list_id     uuid not null references public.lists (id) on delete cascade,
  tmdb_id     integer not null,
  media_type  text not null check (media_type in ('movie', 'tv')),
  title       text not null,
  year        text,
  poster      text,
  added_by    uuid default auth.uid() references auth.users (id) on delete set null,
  added_at    timestamptz not null default now(),
  watched     boolean not null default false,
  unique (list_id, media_type, tmdb_id)
);

-- ¿Estoy en esta lista?
create or replace function public.is_list_member(l uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from list_members where list_id = l and user_id = auth.uid());
$$;

-- Quien crea la lista entra en ella
create or replace function public.list_add_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into list_members (list_id, user_id) values (new.id, new.owner) on conflict do nothing;
  return new;
end $$;
drop trigger if exists list_add_owner on public.lists;
create trigger list_add_owner after insert on public.lists for each row execute function public.list_add_owner();

-- Entrar en una lista con el enlace de invitación
create or replace function public.join_list(l uuid)
returns text language plpgsql security definer set search_path = public as $$
declare n text;
begin
  if auth.uid() is null then return null; end if;
  select name into n from lists where id = l;
  if n is null then return null; end if;
  insert into list_members (list_id, user_id) values (l, auth.uid()) on conflict do nothing;
  return n;
end $$;

alter table public.lists        enable row level security;
alter table public.list_members enable row level security;
alter table public.list_items   enable row level security;

drop policy if exists "ver mis listas" on public.lists;
create policy "ver mis listas" on public.lists for select to authenticated using ((select auth.uid()) = owner or public.is_list_member(id));
drop policy if exists "crear listas" on public.lists;
create policy "crear listas" on public.lists for insert to authenticated with check ((select auth.uid()) = owner);
drop policy if exists "cambiar mis listas" on public.lists;
create policy "cambiar mis listas" on public.lists for update to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
drop policy if exists "borrar mis listas" on public.lists;
create policy "borrar mis listas" on public.lists for delete to authenticated using ((select auth.uid()) = owner);

drop policy if exists "ver miembros" on public.list_members;
create policy "ver miembros" on public.list_members for select to authenticated using (public.is_list_member(list_id));
drop policy if exists "salir de una lista" on public.list_members;
create policy "salir de una lista" on public.list_members for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "títulos de mis listas" on public.list_items;
create policy "títulos de mis listas" on public.list_items for all to authenticated
  using (public.is_list_member(list_id)) with check (public.is_list_member(list_id));

grant select, insert, update, delete on public.lists, public.list_items to authenticated;
grant select, delete on public.list_members to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.join_list(uuid), public.is_list_member(uuid) to authenticated;
revoke execute on function public.join_list(uuid) from anon;

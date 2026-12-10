-- HYPE · «Esta noche, en grupo» y vistas automáticas en listas compartidas
-- Pégalo DESPUÉS de listas.sql y amigos-y-planes.sql: Supabase → SQL Editor → New query → Run.
-- Se puede ejecutar más de una vez.

-- Grupos guardados («Familia», «Con Jon»…): solo los ves tú
create table if not exists public.friend_groups (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 30),
  members     uuid[] not null default '{}',
  created_at  timestamptz not null default now()
);
alter table public.friend_groups enable row level security;
drop policy if exists "mis grupos" on public.friend_groups;
create policy "mis grupos" on public.friend_groups for all to authenticated
  using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);

-- Una noche: quién está, qué cartas hay y si habéis coincidido
create table if not exists public.nights (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  members     uuid[] not null,
  kind        text not null default 'any' check (kind in ('any', 'movie', 'tv')),
  providers   integer[] not null default '{}',
  items       jsonb not null default '[]',
  status      text not null default 'abierta' check (status in ('abierta', 'elegida')),
  chosen      jsonb,
  chosen_at   timestamptz,
  created_at  timestamptz not null default now()
);
create table if not exists public.night_members (
  night_id    uuid not null references public.nights (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  joined_at   timestamptz not null default now(),
  primary key (night_id, user_id)
);
create table if not exists public.night_votes (
  night_id    uuid not null references public.nights (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item        text not null,
  yes         boolean not null,
  voted_at    timestamptz not null default now(),
  primary key (night_id, user_id, item)
);

create or replace function public.is_night_member(n uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from nights where id = n and auth.uid() = any (members));
$$;

alter table public.nights        enable row level security;
alter table public.night_members enable row level security;
alter table public.night_votes   enable row level security;
drop policy if exists "ver mis noches" on public.nights;
create policy "ver mis noches" on public.nights for select to authenticated using ((select auth.uid()) = any (members));
drop policy if exists "crear noches" on public.nights;
create policy "crear noches" on public.nights for insert to authenticated
  with check ((select auth.uid()) = owner and (select auth.uid()) = any (members) and cardinality(members) between 2 and 12);
drop policy if exists "ver la sala" on public.night_members;
create policy "ver la sala" on public.night_members for select to authenticated using (public.is_night_member(night_id));
drop policy if exists "entrar en la sala" on public.night_members;
create policy "entrar en la sala" on public.night_members for insert to authenticated
  with check ((select auth.uid()) = user_id and public.is_night_member(night_id));
drop policy if exists "ver votos" on public.night_votes;
create policy "ver votos" on public.night_votes for select to authenticated using (public.is_night_member(night_id));

-- Plataformas que tenéis todos (solo si tú estás entre ellos)
create or replace function public.common_platforms(people uuid[])
returns integer[] language plpgsql stable security definer set search_path = public as $$
declare r integer[]; p uuid;
begin
  if auth.uid() is null or not (auth.uid() = any (people)) then return '{}'; end if;
  foreach p in array people loop
    if r is null then select platforms into r from profiles where id = p;
    else select array(select unnest(r) intersect select unnest(coalesce((select platforms from profiles where id = p), '{}'))) into r;
    end if;
  end loop;
  return coalesce(r, '{}');
end $$;

-- Apuntar algo como visto a varias personas a la vez (uso interno)
create or replace function public._mark_seen(people uuid[], it jsonb)
returns void language sql security definer set search_path = public as $$
  insert into watched (user_id, tmdb_id, media_type, title, year, poster, minutes, genres)
  select p, (it->>'id')::int, it->>'type', it->>'title', it->>'year', it->>'poster',
         coalesce((it->>'minutes')::int, 0),
         coalesce(array(select jsonb_array_elements_text(coalesce(it->'genres', '[]'))::int), '{}')
  from unnest(people) p
  on conflict (user_id, media_type, tmdb_id) do nothing;
$$;
revoke execute on function public._mark_seen(uuid[], jsonb) from public, anon, authenticated;

-- Elegir: la primera vez que se elige, se apunta como vista a todos
create or replace function public._choose(n uuid, it jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare ms uuid[];
begin
  update nights set status = 'elegida', chosen = it, chosen_at = now() where id = n and status = 'abierta' returning members into ms;
  if ms is not null then perform public._mark_seen(ms, it); end if;
  return (select chosen from nights where id = n);
end $$;
revoke execute on function public._choose(uuid, jsonb) from public, anon, authenticated;

-- Votar. Si a todos os gusta la misma, ¡coincidencia!
create or replace function public.night_vote(n uuid, k text, yes boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare nt nights; it jsonb; votes int;
begin
  select * into nt from nights where id = n and auth.uid() = any (members);
  if not found then return null; end if;
  insert into night_votes (night_id, user_id, item, yes) values (n, auth.uid(), k, yes)
    on conflict (night_id, user_id, item) do update set yes = excluded.yes, voted_at = now();
  if nt.status <> 'abierta' or not yes then return null; end if;
  select count(*) into votes from night_votes nv where nv.night_id = n and nv.item = k and nv.yes and nv.user_id = any (nt.members);
  if votes < cardinality(nt.members) then return null; end if;
  select x into it from jsonb_array_elements(nt.items) x where (x->>'type') || '-' || (x->>'id') = k limit 1;
  if it is null then return null; end if;
  return public._choose(n, it);
end $$;

-- Sin coincidencia: elegir una de las más votadas
create or replace function public.night_pick(n uuid, k text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare it jsonb;
begin
  if not public.is_night_member(n) then return null; end if;
  select x into it from nights, jsonb_array_elements(items) x where id = n and (x->>'type') || '-' || (x->>'id') = k limit 1;
  if it is null then return null; end if;
  return public._choose(n, it);
end $$;

-- Listas compartidas: marcar «Vista» la apunta a todos los de la lista
create or replace function public.list_item_seen(i bigint, yes boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare li list_items; ms uuid[];
begin
  select * into li from list_items where id = i;
  if not found or not public.is_list_member(li.list_id) then return false; end if;
  update list_items set watched = yes where id = i;
  if yes then
    select array_agg(user_id) into ms from list_members where list_id = li.list_id;
    perform public._mark_seen(ms, jsonb_build_object('id', li.tmdb_id, 'type', li.media_type, 'title', li.title, 'year', li.year, 'poster', li.poster,
      'minutes', case when li.media_type = 'movie' then 110 else 360 end));
  end if;
  return true;
end $$;

grant select, insert, update, delete on public.friend_groups to authenticated;
grant select, insert on public.nights, public.night_members to authenticated;
grant select on public.night_votes to authenticated;
grant execute on function public.is_night_member(uuid), public.common_platforms(uuid[]), public.night_vote(uuid, text, boolean),
  public.night_pick(uuid, text), public.list_item_seen(bigint, boolean) to authenticated;
revoke execute on function public.common_platforms(uuid[]), public.night_vote(uuid, text, boolean), public.night_pick(uuid, text),
  public.list_item_seen(bigint, boolean) from anon;

-- HYPE · Encontrar a un amigo por su correo (aunque aún no haya puesto su nombre)
-- Pégalo en Supabase → SQL Editor → New query → Run. Se puede ejecutar más de una vez.
-- Solo devuelve alguien si escribes su correo exacto; no se puede usar para ver la lista de correos.

create or replace function public.find_user_by_email(e text)
returns table (id uuid, name text, hue integer, avatar text)
language sql stable security definer set search_path = public, auth as $$
  select u.id,
         coalesce(p.name, initcap(split_part(u.email, '@', 1))),
         coalesce(p.hue, 20),
         to_jsonb(p) ->> 'avatar'
  from auth.users u
  left join public.public_profiles p on p.id = u.id
  where auth.uid() is not null
    and lower(u.email) = lower(trim(e))
    and u.id <> auth.uid()
  limit 1;
$$;
revoke execute on function public.find_user_by_email(text) from public, anon;
grant execute on function public.find_user_by_email(text) to authenticated;

-- Buscar por nombre sin importar tildes ni mayúsculas («inaki» encuentra a «Iñaki»)
create extension if not exists unaccent with schema extensions;
create or replace function public.search_people(q text)
returns table (id uuid, name text, hue integer, avatar text)
language sql stable security definer set search_path = public, extensions as $$
  select p.id, p.name, p.hue, to_jsonb(p) ->> 'avatar'
  from public.public_profiles p
  where auth.uid() is not null
    and p.id <> auth.uid()
    and char_length(trim(q)) >= 2
    and extensions.unaccent(lower(p.name)) like '%' || extensions.unaccent(lower(trim(q))) || '%'
  order by (extensions.unaccent(lower(p.name)) like extensions.unaccent(lower(trim(q))) || '%') desc, p.name
  limit 20;
$$;
revoke execute on function public.search_people(text) from public, anon;
grant execute on function public.search_people(text) to authenticated;

-- La gente a la que sigues, aunque aún no haya puesto nombre (sale la primera parte de su correo)
create or replace function public.my_friends()
returns table (id uuid, name text, hue integer, avatar text)
language sql stable security definer set search_path = public, auth as $$
  select u.id,
         coalesce(p.name, initcap(split_part(u.email, '@', 1))),
         coalesce(p.hue, 20),
         to_jsonb(p) ->> 'avatar'
  from public.follows f
  join auth.users u on u.id = f.followee
  left join public.public_profiles p on p.id = u.id
  where f.follower = auth.uid()
  order by 2;
$$;
revoke execute on function public.my_friends() from public, anon;
grant execute on function public.my_friends() to authenticated;

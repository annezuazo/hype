-- ════════════════════════════════════════════════════════════════════
--  HYPE · nombres únicos (dos personas no pueden llamarse igual)
--  Supabase → SQL Editor → New query → pega TODO esto → Run
--  Se puede ejecutar varias veces.
--  «Zuzu», «zuzu» y « ZUZU » cuentan como el mismo nombre.
-- ════════════════════════════════════════════════════════════════════

-- 1) Si ya hay nombres repetidos, el que lo puso primero se lo queda
--    y a los demás se les añade un número («Zuzu 2», «Zuzu 3»…).
do $$
declare r record; n int; nuevo text;
begin
  for r in
    select id, name from (
      select id, name, row_number() over (partition by lower(btrim(name)) order by created_at, id) as pos
      from public.public_profiles
    ) t where pos > 1
  loop
    n := 2;
    loop
      nuevo := left(btrim(r.name), 27) || ' ' || n;
      exit when not exists (select 1 from public.public_profiles where lower(btrim(name)) = lower(nuevo));
      n := n + 1;
    end loop;
    update public.public_profiles set name = nuevo where id = r.id;
  end loop;
end $$;

-- 2) A partir de ahora la base de datos no deja repetir nombre
create unique index if not exists public_profiles_nombre_unico
  on public.public_profiles (lower(btrim(name)));

-- 3) Para que la app pueda avisar antes de guardar («ese nombre ya está cogido»)
create or replace function public.name_available(n text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (
    select 1 from public.public_profiles
    where lower(btrim(name)) = lower(btrim(n))
      and id is distinct from auth.uid()
  );
$$;

revoke all on function public.name_available(text) from public;
grant execute on function public.name_available(text) to anon, authenticated;

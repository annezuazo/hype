-- ════════════════════════════════════════════════════════════════════
--  HYPE · nota de la gente y Top 10
--  Supabase → SQL Editor → New query → pega TODO esto → Run
--  (Necesita social.sql ejecutado antes.)
-- ════════════════════════════════════════════════════════════════════

-- Nota media de la gente de HYPE para un título (sobre 10) y cuántas notas hay
create or replace function public.hype_score(p_type text, p_id integer)
returns table (score numeric, votes integer)
language sql stable security definer set search_path = public as $$
  select round(avg(rating) * 2, 1), count(*)::int
  from watched
  where media_type = p_type and tmdb_id = p_id and rating is not null;
$$;

-- Top 10 de la gente (pelis o series). Usa una media "con prudencia":
-- un título con una sola nota de 5 no adelanta a otro con muchas notas altas.
create or replace function public.hype_top(p_type text, p_limit integer default 10)
returns table (tmdb_id integer, title text, year text, poster text, score numeric, votes integer)
language sql stable security definer set search_path = public as $$
  select tmdb_id, max(title), max(year), max(poster),
         round(avg(rating) * 2, 1) as score, count(*)::int as votes
  from watched
  where media_type = p_type and rating is not null
  group by tmdb_id
  order by (sum(rating) + 3.5 * 3) / (count(*) + 3) desc, count(*) desc
  limit least(greatest(p_limit, 1), 50);
$$;

revoke all on function public.hype_score(text, integer) from public, anon;
revoke all on function public.hype_top(text, integer) from public, anon;
grant execute on function public.hype_score(text, integer) to authenticated;
grant execute on function public.hype_top(text, integer) to authenticated;

-- ════════════════════════════════════════════════════════════════════
--  HYPE · lista de espera de la tienda
--  Supabase → SQL Editor → New query → pega TODO esto → Run
-- ════════════════════════════════════════════════════════════════════
create table if not exists public.merch_waitlist (
  id          bigint generated always as identity primary key,
  email       text not null check (char_length(email) between 5 and 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  product     text not null check (char_length(product) <= 40),
  color       text check (char_length(color) <= 20),
  size        text check (char_length(size) <= 8),
  lang        text check (lang in ('es', 'eu', 'en')),
  created_at  timestamptz not null default now(),
  unique (email, product)
);

alter table public.merch_waitlist enable row level security;

-- Cualquiera puede apuntarse, pero nadie puede ver la lista desde la web (solo tú, en Supabase)
drop policy if exists "apuntarse" on public.merch_waitlist;
create policy "apuntarse" on public.merch_waitlist for insert to anon, authenticated with check (true);

grant usage on schema public to anon, authenticated;
grant insert on public.merch_waitlist to anon, authenticated;
grant select, delete on public.merch_waitlist to service_role;

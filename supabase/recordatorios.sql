-- HYPE · «Recuérdamelo»: el día que sale, te llega un aviso
-- Pégalo en Supabase → SQL Editor → New query → Run. Se puede ejecutar más de una vez.

create table if not exists public.reminders (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tmdb_id     integer not null,
  media_type  text not null check (media_type in ('movie', 'tv')),
  title       text not null,
  poster      text,
  date        date not null,
  label       text,
  sent        boolean not null default false,
  created_at  timestamptz not null default now(),
  primary key (user_id, media_type, tmdb_id, date)
);
create index if not exists reminders_day on public.reminders (date) where not sent;

alter table public.reminders enable row level security;
drop policy if exists "mis recordatorios" on public.reminders;
create policy "mis recordatorios" on public.reminders for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.reminders to authenticated;
grant select, update on public.reminders to service_role;

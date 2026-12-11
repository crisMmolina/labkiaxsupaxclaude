-- Labkia schema. Run once in Supabase → SQL Editor.
-- Also enable: Authentication → Sign In / Providers → "Allow anonymous sign-ins".

create table if not exists public.scripts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default 'Mi guion',
  text text not null,
  sentences text[] not null,
  created_at timestamptz not null default now()
);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  script_id uuid not null references public.scripts(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  duration_s integer
);

create table if not exists public.cues (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sentence_idx integer not null,
  kind text not null check (kind in ('requested', 'silence')),
  at timestamptz not null default now()
);

create index if not exists cues_session_idx on public.cues(session_id);
create index if not exists sessions_script_idx on public.sessions(script_id);

alter table public.scripts enable row level security;
alter table public.sessions enable row level security;
alter table public.cues enable row level security;

drop policy if exists "own scripts" on public.scripts;
create policy "own scripts" on public.scripts
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own sessions" on public.sessions;
create policy "own sessions" on public.sessions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own cues" on public.cues;
create policy "own cues" on public.cues
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- New projects do not expose new tables to the Data API by default: grant the signed-in role (anonymous users included).
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.scripts, public.sessions, public.cues to authenticated;

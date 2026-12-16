-- test-me optional cloud history schema (opt-in only)
-- Stores consented metric summaries and user-selected text ONLY.
-- Never stores raw camera frames, video, or biometric face/voice templates.

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  preferred_language text not null default 'en',
  consent_history boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.rubrics (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  criteria jsonb not null default '[]'::jsonb,
  source_version integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  rubric_id uuid references public.rubrics(id) on delete set null,
  scenario text not null,
  title text not null,
  objective text not null default '',
  language text not null default 'en',
  consent_granted boolean not null default false,
  source_version integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.sessions(id) on delete cascade,
  label text not null default 'Take 1',
  duration_ms integer not null check (duration_ms >= 0),
  transcript_text text not null default '',
  source_version integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.metric_summaries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  speaking_wpm numeric,
  articulation_wpm numeric,
  pitch_median_hz numeric,
  pause_count integer not null default 0,
  source_version integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.observations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  time_ms integer not null default 0,
  kind text not null default 'note',
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.practice_goals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete set null,
  goal_text text not null,
  next_drill text not null default '',
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security on every table
alter table public.profiles enable row level security;
alter table public.rubrics enable row level security;
alter table public.sessions enable row level security;
alter table public.attempts enable row level security;
alter table public.metric_summaries enable row level security;
alter table public.observations enable row level security;
alter table public.practice_goals enable row level security;

-- Owner-scoped policies for profiles
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_delete_own" on public.profiles
  for delete using (auth.uid() = id);

-- Owner-scoped policies for rubrics
create policy "rubrics_select_own" on public.rubrics
  for select using (auth.uid() = owner_id);
create policy "rubrics_insert_own" on public.rubrics
  for insert with check (auth.uid() = owner_id);
create policy "rubrics_update_own" on public.rubrics
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "rubrics_delete_own" on public.rubrics
  for delete using (auth.uid() = owner_id);

-- Owner-scoped policies for sessions (including cross-user rubric ownership check)
create policy "sessions_select_own" on public.sessions
  for select using (auth.uid() = owner_id);
create policy "sessions_insert_own" on public.sessions
  for insert with check (
    auth.uid() = owner_id
    and (
      rubric_id is null
      or exists (
        select 1 from public.rubrics r
        where r.id = rubric_id and r.owner_id = auth.uid()
      )
    )
  );
create policy "sessions_update_own" on public.sessions
  for update using (auth.uid() = owner_id)
  with check (
    auth.uid() = owner_id
    and (
      rubric_id is null
      or exists (
        select 1 from public.rubrics r
        where r.id = rubric_id and r.owner_id = auth.uid()
      )
    )
  );
create policy "sessions_delete_own" on public.sessions
  for delete using (auth.uid() = owner_id);

-- Owner-scoped policies for attempts (verified against parent session owner)
create policy "attempts_select_own" on public.attempts
  for select using (auth.uid() = owner_id);
create policy "attempts_insert_own" on public.attempts
  for insert with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.sessions s
      where s.id = session_id and s.owner_id = auth.uid()
    )
  );
create policy "attempts_update_own" on public.attempts
  for update using (auth.uid() = owner_id)
  with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.sessions s
      where s.id = session_id and s.owner_id = auth.uid()
    )
  );
create policy "attempts_delete_own" on public.attempts
  for delete using (auth.uid() = owner_id);

-- Owner-scoped policies for metric_summaries (verified against parent attempt owner)
create policy "metric_summaries_select_own" on public.metric_summaries
  for select using (auth.uid() = owner_id);
create policy "metric_summaries_insert_own" on public.metric_summaries
  for insert with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.attempts a
      where a.id = attempt_id and a.owner_id = auth.uid()
    )
  );
create policy "metric_summaries_update_own" on public.metric_summaries
  for update using (auth.uid() = owner_id)
  with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.attempts a
      where a.id = attempt_id and a.owner_id = auth.uid()
    )
  );
create policy "metric_summaries_delete_own" on public.metric_summaries
  for delete using (auth.uid() = owner_id);

-- Owner-scoped policies for observations (verified against parent attempt owner)
create policy "observations_select_own" on public.observations
  for select using (auth.uid() = owner_id);
create policy "observations_insert_own" on public.observations
  for insert with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.attempts a
      where a.id = attempt_id and a.owner_id = auth.uid()
    )
  );
create policy "observations_update_own" on public.observations
  for update using (auth.uid() = owner_id)
  with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.attempts a
      where a.id = attempt_id and a.owner_id = auth.uid()
    )
  );
create policy "observations_delete_own" on public.observations
  for delete using (auth.uid() = owner_id);

-- Owner-scoped policies for practice_goals
create policy "practice_goals_select_own" on public.practice_goals
  for select using (auth.uid() = owner_id);
create policy "practice_goals_insert_own" on public.practice_goals
  for insert with check (
    auth.uid() = owner_id
    and (
      session_id is null
      or exists (
        select 1 from public.sessions s
        where s.id = session_id and s.owner_id = auth.uid()
      )
    )
  );
create policy "practice_goals_update_own" on public.practice_goals
  for update using (auth.uid() = owner_id)
  with check (
    auth.uid() = owner_id
    and (
      session_id is null
      or exists (
        select 1 from public.sessions s
        where s.id = session_id and s.owner_id = auth.uid()
      )
    )
  );
create policy "practice_goals_delete_own" on public.practice_goals
  for delete using (auth.uid() = owner_id);

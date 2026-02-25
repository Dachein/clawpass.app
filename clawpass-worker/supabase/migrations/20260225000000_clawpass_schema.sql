-- ClawPass: cookies, api_tokens, access_logs with RLS

-- Table: cookies
create table if not exists public.cookies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  domain text not null,
  cookies_encrypted text not null,
  cookie_count int default 0,
  captured_at timestamptz default now(),
  expires_at timestamptz,
  updated_at timestamptz default now(),
  unique(user_id, domain)
);

alter table public.cookies enable row level security;

create policy "users_own_cookies"
  on public.cookies for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Table: api_tokens
create table if not exists public.api_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token_hash text not null,
  name text default 'default',
  last_used_at timestamptz,
  created_at timestamptz default now(),
  revoked boolean default false
);

alter table public.api_tokens enable row level security;

create policy "users_own_tokens"
  on public.api_tokens for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Table: access_logs
create table if not exists public.access_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id),
  domain text,
  skill_id text,
  status text,
  duration_ms int,
  created_at timestamptz default now()
);

alter table public.access_logs enable row level security;

create policy "users_see_own_logs"
  on public.access_logs for select
  using (auth.uid() = user_id);

-- Worker or user context can insert logs for the user
create policy "users_insert_own_logs"
  on public.access_logs for insert
  with check (auth.uid() = user_id);

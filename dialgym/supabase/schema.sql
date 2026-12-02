-- Run in the Supabase SQL editor. All user-owned records are isolated by RLS.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  practice_role text not null default 'cold_caller' check (practice_role in ('cold_caller', 'sales', 'advisor', 'recruitment', 'fundraising', 'real_estate', 'customer_support', 'account_management', 'collections', 'interview', 'other')),
  custom_role text,
  onboarding_complete boolean not null default true,
  default_difficulty text not null default 'standard' check (default_difficulty in ('warmup', 'standard', 'tough')),
  default_conversation_style text not null default 'mixed' check (default_conversation_style in ('mixed', 'calm', 'upbeat', 'distracted', 'skeptical', 'frustrated')),
  plan text not null default 'free' check (plan in ('free', 'paid')),
  plan_expires_at timestamptz,
  currency text check (currency in ('NGN', 'USD')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.scripts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text unique,
  original_filename text not null,
  extracted_text text not null,
  industry text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint scripts_path_belongs_to_user check (storage_path is null or storage_path like user_id::text || '/%')
);
create unique index if not exists scripts_id_user_unique on public.scripts(id, user_id);
create index if not exists scripts_user_created_idx on public.scripts(user_id, created_at desc);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  script_id uuid not null references public.scripts(id) on delete cascade,
  difficulty text not null default 'standard' check (difficulty in ('warmup', 'standard', 'tough')),
  practice_role text not null default 'cold_caller',
  custom_role text,
  generated_script boolean not null default false,
  practice_context jsonb not null default '{}'::jsonb,
  objections jsonb not null default '[]'::jsonb,
  transcript jsonb not null default '[]'::jsonb,
  rounds_completed integer not null default 0 check (rounds_completed >= 0),
  status text not null default 'in_progress' check (status in ('in_progress', 'passed', 'failed', 'abandoned')),
  outcome text check (outcome in ('transfer_agreed', 'round_limit', 'ended_early')),
  score_summary jsonb not null default '{}'::jsonb,
  transfer_checks jsonb not null default '{"scriptPointCovered": false, "concernResolved": false, "transferRequested": false}'::jsonb,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sessions_user_owns_script foreign key (script_id, user_id) references public.scripts(id, user_id) on delete cascade
);
alter table public.sessions add column if not exists status text not null default 'in_progress';
alter table public.profiles add column if not exists practice_role text not null default 'cold_caller';
alter table public.profiles add column if not exists custom_role text;
alter table public.profiles add column if not exists onboarding_complete boolean not null default true;
alter table public.profiles add column if not exists default_difficulty text not null default 'standard';
alter table public.profiles add column if not exists default_conversation_style text not null default 'mixed';
alter table public.sessions add column if not exists practice_role text not null default 'cold_caller';
alter table public.sessions add column if not exists custom_role text;
alter table public.sessions add column if not exists generated_script boolean not null default false;
alter table public.sessions add column if not exists practice_context jsonb not null default '{}'::jsonb;
alter table public.profiles drop constraint if exists profiles_practice_role_check;
alter table public.profiles add constraint profiles_practice_role_check check (practice_role in ('cold_caller', 'sales', 'advisor', 'recruitment', 'fundraising', 'real_estate', 'customer_support', 'account_management', 'collections', 'interview', 'other'));
alter table public.profiles drop constraint if exists profiles_default_difficulty_check;
alter table public.profiles add constraint profiles_default_difficulty_check check (default_difficulty in ('warmup', 'standard', 'tough'));
alter table public.profiles drop constraint if exists profiles_default_conversation_style_check;
alter table public.profiles add constraint profiles_default_conversation_style_check check (default_conversation_style in ('mixed', 'calm', 'upbeat', 'distracted', 'skeptical', 'frustrated'));
alter table public.sessions drop constraint if exists sessions_practice_role_check;
alter table public.sessions add constraint sessions_practice_role_check check (practice_role in ('cold_caller', 'sales', 'advisor', 'recruitment', 'fundraising', 'real_estate', 'customer_support', 'account_management', 'collections', 'interview', 'other'));
alter table public.sessions add column if not exists outcome text;
alter table public.sessions add column if not exists score_summary jsonb not null default '{}'::jsonb;
alter table public.sessions add column if not exists transfer_checks jsonb not null default '{"scriptPointCovered": false, "concernResolved": false, "transferRequested": false}'::jsonb;
alter table public.sessions add column if not exists finished_at timestamptz;
alter table public.sessions drop constraint if exists sessions_status_check;
alter table public.sessions add constraint sessions_status_check check (status in ('in_progress', 'passed', 'failed', 'abandoned'));
alter table public.sessions drop constraint if exists sessions_outcome_check;
alter table public.sessions add constraint sessions_outcome_check check (outcome is null or outcome in ('transfer_agreed', 'goal_reached', 'round_limit', 'ended_early'));
create index if not exists sessions_user_created_idx on public.sessions(user_id, created_at desc);

create table if not exists public.usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null default (now() at time zone 'utc')::date,
  usage_type text not null check (usage_type in ('session', 'llm_input_tokens', 'llm_output_tokens', 'transcription_seconds', 'search')),
  quantity bigint not null default 0 check (quantity >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date, usage_type)
);

alter table public.profiles enable row level security;
alter table public.scripts enable row level security;
alter table public.sessions enable row level security;
alter table public.usage enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
-- No client insert/update/delete policies for profiles: plan fields are server controlled.

drop policy if exists "Users can manage own scripts" on public.scripts;
create policy "Users can manage own scripts" on public.scripts for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Users can manage own sessions" on public.sessions;
drop policy if exists "Users can read own sessions" on public.sessions;
create policy "Users can read own sessions" on public.sessions for select to authenticated
  using ((select auth.uid()) = user_id);
-- Session writes happen in authenticated server routes after ownership checks using a server-only service role key.

drop policy if exists "Users can read own usage" on public.usage;
create policy "Users can read own usage" on public.usage for select to authenticated using ((select auth.uid()) = user_id);
-- Mutate usage only through trusted server code using a server-only service role key.

create or replace function public.create_profile_for_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, practice_role, custom_role, onboarding_complete)
  values (
    new.id,
    'cold_caller',
    null,
    false
  ) on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
  for each row execute procedure public.create_profile_for_user();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('scripts', 'scripts', false, 4194304, array['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

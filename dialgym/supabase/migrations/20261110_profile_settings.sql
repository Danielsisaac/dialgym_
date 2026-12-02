-- Apply this in the Supabase SQL editor if saving practice settings reports
-- that the profiles table is missing columns. Safe to run more than once.
alter table public.profiles
  add column if not exists practice_role text not null default 'cold_caller',
  add column if not exists custom_role text,
  add column if not exists onboarding_complete boolean not null default true,
  add column if not exists default_difficulty text not null default 'standard',
  add column if not exists default_conversation_style text not null default 'mixed';

alter table public.profiles
  drop constraint if exists profiles_practice_role_check,
  drop constraint if exists profiles_default_difficulty_check,
  drop constraint if exists profiles_default_conversation_style_check;

alter table public.profiles
  add constraint profiles_practice_role_check check (practice_role in ('cold_caller', 'sales', 'advisor', 'recruitment', 'fundraising', 'real_estate', 'customer_support', 'account_management', 'collections', 'interview', 'other')),
  add constraint profiles_default_difficulty_check check (default_difficulty in ('warmup', 'standard', 'tough')),
  add constraint profiles_default_conversation_style_check check (default_conversation_style in ('mixed', 'calm', 'upbeat', 'distracted', 'skeptical', 'frustrated'));

notify pgrst, 'reload schema';

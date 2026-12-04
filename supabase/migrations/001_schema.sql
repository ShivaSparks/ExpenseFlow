-- Migration 001: Multi-tenant ExpenseFLOW Schema (100-user deployment)
-- Rollback: supabase/rollbacks/rollback_001_schema.sql

create extension if not exists "pgcrypto";

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 1. User Profiles (strictly NO role or admin columns exposed here)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'User'
    check (char_length(trim(display_name)) between 1 and 80),
  email text not null
    check (char_length(email) between 3 and 254),
  avatar_url text
    check (
      avatar_url is null
      or (
        char_length(avatar_url) <= 65536
        and (
          avatar_url ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'
          or avatar_url ~ '^https://lh[3-6]\.googleusercontent\.com/.+$'
        )
      )
    ),
  theme text not null default 'default'
    check (theme in ('default', 'spiderman')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- 2. Groups
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 48),
  color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

create trigger trg_groups_updated_at
  before update on public.groups
  for each row execute function public.touch_updated_at();

-- 3. Categories (composite FK prevents linking to another user's group)
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  group_id uuid not null,
  name text not null check (char_length(trim(name)) between 1 and 48),
  icon text not null default 'tag' check (char_length(icon) between 1 and 32),
  lumpy boolean not null default false,
  archived boolean not null default false,
  sort_order integer not null default 0 check (sort_order between 0 and 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  constraint fk_categories_user_group
    foreign key (user_id, group_id)
    references public.groups(user_id, id)
    on delete restrict
);

create trigger trg_categories_updated_at
  before update on public.categories
  for each row execute function public.touch_updated_at();

-- 4. Financial Entries (integer paise > 0; composite FK prevents linking to another user's category)
create table public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null,
  entry_date date not null check (entry_date between date '2000-01-01' and date '2100-12-31'),
  amount_paise bigint not null check (amount_paise > 0 and amount_paise <= 100000000000),
  note text check (note is null or char_length(note) <= 280),
  idempotency_key text check (idempotency_key is null or char_length(idempotency_key) <= 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fk_entries_user_category
    foreign key (user_id, category_id)
    references public.categories(user_id, id)
    on delete restrict,
  unique (user_id, idempotency_key)
);

create trigger trg_entries_updated_at
  before update on public.entries
  for each row execute function public.touch_updated_at();

-- 5. Monthly Budgets & Per-Month Duel Settings
create table public.monthly_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  month_key text not null check (month_key ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  budget_paise bigint not null default 1000000
    check (budget_paise between 10000 and 100000000000),
  duel_title text check (duel_title is null or char_length(trim(duel_title)) between 1 and 60),
  duel_target_type text check (duel_target_type is null or duel_target_type in ('categories', 'groups')),
  duel_left_id uuid,
  duel_right_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, month_key)
);

create trigger trg_monthly_budgets_updated_at
  before update on public.monthly_budgets
  for each row execute function public.touch_updated_at();

-- 6. User Preferences
create table public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  default_monthly_budget_paise bigint not null default 1000000
    check (default_monthly_budget_paise between 10000 and 100000000000),
  lumpy_excluded boolean not null default true,
  updated_at timestamptz not null default now()
);

create trigger trg_user_settings_updated_at
  before update on public.user_settings
  for each row execute function public.touch_updated_at();

-- Lean Indexes for month/range queries & FK lookups
create index idx_entries_user_date on public.entries (user_id, entry_date desc, created_at desc);
create index idx_entries_user_category on public.entries (user_id, category_id, entry_date desc);
create index idx_categories_user_group on public.categories (user_id, group_id, archived, sort_order);
create index idx_groups_user on public.groups (user_id);

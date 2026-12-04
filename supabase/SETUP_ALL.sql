-- =============================================================================
-- ExpenseFLOW — Consolidated Production Database Setup
-- =============================================================================
-- INTENDED FOR A FRESH DATABASE ONLY.
-- DO NOT RERUN THIS SCRIPT AFTER A SUCCESSFUL EXECUTION.
--
-- Features included atomically in a single transaction:
--   1. Multi-tenant schema, integer-paise checks, composite tenant FKs (incl. duels)
--   2. Strict Row Level Security (RLS), immutable owner triggers, auto-seeding
--   3. Non-exposed private schema + singleton single-superuser table & guard
--   4. Atomic per-user quota advisory locks, 100-user cap, invite gating,
--      and fail-closed Google-only public registration Auth Hook
--   5. Availability RPC, rate-limited exports, bulk migration RPC, private ops RPCs
--
-- Execution: Paste entire file into Supabase SQL Editor and click Run ONCE.
-- If anything inside fails, PostgreSQL rolls back the entire transaction cleanly.
-- =============================================================================

BEGIN;

-- Guard: prevent accidental re-execution on an already-initialized database
do $$
begin
  if to_regclass('public.profiles') is not null
     or to_regclass('private.app_admins') is not null then
    raise exception 'SETUP_ALL.sql is for a fresh database only and must not be rerun after successful execution.';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. SCHEMA, COMPOSITE TENANT FOREIGN KEYS & INDEXES
-- -----------------------------------------------------------------------------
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

revoke all on function public.touch_updated_at() from public, anon, authenticated;

-- 1.1 Profiles (strictly NO role or admin columns)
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

-- 1.2 Groups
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

-- 1.3 Categories (composite FK prevents linking to another user's group)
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
    on delete no action
);

create trigger trg_categories_updated_at
  before update on public.categories
  for each row execute function public.touch_updated_at();

-- 1.4 Financial Entries (integer paise > 0; composite FK prevents cross-user categoryId)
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
    on delete no action,
  unique (user_id, idempotency_key)
);

create trigger trg_entries_updated_at
  before update on public.entries
  for each row execute function public.touch_updated_at();

-- 1.5 Monthly Budgets & Ownership-Enforced Duel Targets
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
  -- Typed generated FK columns enforce same-user ownership respecting duel_target_type via MATCH SIMPLE
  duel_left_cat_id uuid generated always as (
    case when duel_target_type = 'categories' then duel_left_id else null end
  ) stored,
  duel_right_cat_id uuid generated always as (
    case when duel_target_type = 'categories' then duel_right_id else null end
  ) stored,
  duel_left_grp_id uuid generated always as (
    case when duel_target_type = 'groups' then duel_left_id else null end
  ) stored,
  duel_right_grp_id uuid generated always as (
    case when duel_target_type = 'groups' then duel_right_id else null end
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, month_key),
  constraint chk_duel_fields_consistent check (
    (duel_title is null and duel_target_type is null and duel_left_id is null and duel_right_id is null)
    or (
      duel_title is not null
      and duel_target_type is not null
      and duel_left_id is not null
      and duel_right_id is not null
      and duel_left_id <> duel_right_id
    )
  ),
  constraint fk_budget_duel_left_cat
    foreign key (user_id, duel_left_cat_id)
    references public.categories(user_id, id)
    on delete no action,
  constraint fk_budget_duel_right_cat
    foreign key (user_id, duel_right_cat_id)
    references public.categories(user_id, id)
    on delete no action,
  constraint fk_budget_duel_left_grp
    foreign key (user_id, duel_left_grp_id)
    references public.groups(user_id, id)
    on delete no action,
  constraint fk_budget_duel_right_grp
    foreign key (user_id, duel_right_grp_id)
    references public.groups(user_id, id)
    on delete no action
);

create trigger trg_monthly_budgets_updated_at
  before update on public.monthly_budgets
  for each row execute function public.touch_updated_at();

-- Clear duel references cleanly before deleting an unused category or group
create or replace function public.clear_duels_on_target_delete()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  target_kind text := tg_argv[0];
begin
  update public.monthly_budgets
  set duel_title = null,
      duel_target_type = null,
      duel_left_id = null,
      duel_right_id = null
  where user_id = old.user_id
    and duel_target_type = target_kind
    and (duel_left_id = old.id or duel_right_id = old.id);
  return old;
end;
$$;

revoke all on function public.clear_duels_on_target_delete() from public, anon, authenticated;

create trigger trg_categories_clear_duels_delete
  before delete on public.categories
  for each row execute function public.clear_duels_on_target_delete('categories');

create trigger trg_groups_clear_duels_delete
  before delete on public.groups
  for each row execute function public.clear_duels_on_target_delete('groups');

-- 1.6 User Preferences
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

-- Indexes
create index idx_entries_user_date on public.entries (user_id, entry_date desc, created_at desc);
create index idx_entries_user_category on public.entries (user_id, category_id, entry_date desc);
create index idx_categories_user_group on public.categories (user_id, group_id, archived, sort_order);
create index idx_groups_user on public.groups (user_id);

-- -----------------------------------------------------------------------------
-- 2. STRICT ROW LEVEL SECURITY & DEFAULT USER SEEDING
-- -----------------------------------------------------------------------------
revoke all on all tables in schema public from anon, public;

alter table public.profiles enable row level security;
alter table public.profiles force row level security;
alter table public.groups enable row level security;
alter table public.groups force row level security;
alter table public.categories enable row level security;
alter table public.categories force row level security;
alter table public.entries enable row level security;
alter table public.entries force row level security;
alter table public.monthly_budgets enable row level security;
alter table public.monthly_budgets force row level security;
alter table public.user_settings enable row level security;
alter table public.user_settings force row level security;

revoke insert, delete, update on public.profiles from authenticated;
grant select, update (display_name, avatar_url, theme) on public.profiles to authenticated;

create policy "profiles_select_own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

grant select, insert, update, delete on public.groups to authenticated;
create policy "groups_select_own" on public.groups for select to authenticated using ((select auth.uid()) = user_id);
create policy "groups_insert_own" on public.groups for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "groups_update_own" on public.groups for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "groups_delete_own" on public.groups for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.categories to authenticated;
create policy "categories_select_own" on public.categories for select to authenticated using ((select auth.uid()) = user_id);
create policy "categories_insert_own" on public.categories for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "categories_update_own" on public.categories for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "categories_delete_own" on public.categories for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.entries to authenticated;
create policy "entries_select_own" on public.entries for select to authenticated using ((select auth.uid()) = user_id);
create policy "entries_insert_own" on public.entries for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "entries_update_own" on public.entries for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "entries_delete_own" on public.entries for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.monthly_budgets to authenticated;
create policy "monthly_budgets_select_own" on public.monthly_budgets for select to authenticated using ((select auth.uid()) = user_id);
create policy "monthly_budgets_insert_own" on public.monthly_budgets for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "monthly_budgets_update_own" on public.monthly_budgets for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "monthly_budgets_delete_own" on public.monthly_budgets for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update on public.user_settings to authenticated;
create policy "user_settings_select_own" on public.user_settings for select to authenticated using ((select auth.uid()) = user_id);
create policy "user_settings_insert_own" on public.user_settings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "user_settings_update_own" on public.user_settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create or replace function public.enforce_immutable_user_id()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'Ownership cannot be changed.' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_immutable_user_id() from public, anon, authenticated;

create trigger trg_groups_immutable_owner before update on public.groups for each row execute function public.enforce_immutable_user_id();
create trigger trg_categories_immutable_owner before update on public.categories for each row execute function public.enforce_immutable_user_id();
create trigger trg_entries_immutable_owner before update on public.entries for each row execute function public.enforce_immutable_user_id();
create trigger trg_monthly_budgets_immutable_owner before update on public.monthly_budgets for each row execute function public.enforce_immutable_user_id();
create trigger trg_user_settings_immutable_owner before update on public.user_settings for each row execute function public.enforce_immutable_user_id();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  g_food uuid := gen_random_uuid();
  g_transport uuid := gen_random_uuid();
  g_outings uuid := gen_random_uuid();
  g_academic uuid := gen_random_uuid();
  g_other uuid := gen_random_uuid();
  raw_name text;
  raw_avatar text;
begin
  raw_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    split_part(coalesce(new.email, 'User'), '@', 1)
  );
  raw_name := left(raw_name, 80);

  raw_avatar := new.raw_user_meta_data->>'avatar_url';
  if raw_avatar is not null and raw_avatar !~ '^https://lh[3-6]\.googleusercontent\.com/.+$' then
    raw_avatar := null;
  end if;

  insert into public.profiles (id, display_name, email, avatar_url)
  values (new.id, raw_name, coalesce(new.email, 'user@unknown.local'), raw_avatar)
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.groups (id, user_id, name, color) values
    (g_food, new.id, 'Food', '#C6FF3D'),
    (g_transport, new.id, 'Transport', '#38BDF8'),
    (g_outings, new.id, 'Outings', '#FB923C'),
    (g_academic, new.id, 'Academic', '#A78BFA'),
    (g_other, new.id, 'Other', '#94A3B8');

  insert into public.categories (user_id, group_id, name, icon, lumpy, sort_order) values
    (new.id, g_food, 'Java', 'coffee', false, 0),
    (new.id, g_food, 'Zomato', 'utensils', false, 1),
    (new.id, g_food, 'Vending', 'package', false, 2),
    (new.id, g_transport, 'Bus', 'bus', false, 0),
    (new.id, g_transport, 'Auto', 'navigation', false, 1),
    (new.id, g_outings, 'Outing', 'sparkles', false, 0),
    (new.id, g_academic, 'Exam Fees', 'graduation-cap', true, 0),
    (new.id, g_other, 'Misc', 'tag', false, 0);

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 3. PRIVATE NON-EXPOSED SINGLE SUPERUSER SCHEMA & GUARD
-- -----------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.app_admins (
  singleton boolean primary key default true check (singleton = true),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

revoke all on table private.app_admins from public, anon, authenticated;

create or replace function private.require_admin()
returns void
language plpgsql
security definer
set search_path = private, auth, pg_temp
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from private.app_admins where user_id = (select auth.uid())
  ) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
end;
$$;

revoke all on function private.require_admin() from public, anon, authenticated;

create or replace function public.sys_check_access()
returns boolean
language sql
stable
security definer
set search_path = private, auth, pg_temp
as $$
  select case
    when auth.uid() is null then false
    else exists (select 1 from private.app_admins where user_id = (select auth.uid()))
  end;
$$;

revoke all on function public.sys_check_access() from public, anon;
grant execute on function public.sys_check_access() to authenticated;

-- -----------------------------------------------------------------------------
-- 4. 100-USER CAP, FAIL-CLOSED GOOGLE HOOK, INVITES & ATOMIC PER-USER QUOTAS
-- -----------------------------------------------------------------------------
create table private.system_config (
  id integer primary key default 1 check (id = 1),
  max_users integer not null default 100 check (max_users between 1 and 1000),
  warn_threshold integer not null default 80 check (warn_threshold between 1 and 1000),
  invite_threshold integer not null default 95 check (invite_threshold between 1 and 1000),
  protection_state text not null default 'NORMAL'
    check (protection_state in ('NORMAL', 'WARNING', 'RESTRICTED', 'MAINTENANCE')),
  manual_registration_closed boolean not null default false,
  manual_invite_only boolean not null default false,
  maintenance_message text not null default '' check (char_length(maintenance_message) <= 280),
  updated_at timestamptz not null default now()
);

insert into private.system_config (id) values (1) on conflict (id) do nothing;

create table private.invite_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  used_by uuid references auth.users(id) on delete set null,
  used_email_hash text,
  used_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table private.invite_claims (
  email_hash text primary key,
  invite_id uuid not null references private.invite_codes(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  created_at timestamptz not null default now()
);

create table private.admin_events (
  id uuid primary key default gen_random_uuid(),
  severity text not null check (severity in ('info', 'warning', 'critical')),
  event_type text not null check (char_length(event_type) <= 64),
  details text not null check (char_length(details) <= 500),
  created_at timestamptz not null default now()
);

create table private.rate_buckets (
  bucket_key text not null,
  window_start timestamptz not null,
  hit_count integer not null default 1,
  primary key (bucket_key, window_start)
);

revoke all on all tables in schema private from public, anon, authenticated;

create or replace function private.consume_rate_limit(
  p_bucket_key text,
  p_window_seconds integer,
  p_max_hits integer
)
returns boolean
language plpgsql
security definer
set search_path = private, pg_temp
as $$
declare
  w_start timestamptz;
  new_hits integer;
begin
  w_start := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);

  insert into private.rate_buckets (bucket_key, window_start, hit_count)
  values (p_bucket_key, w_start, 1)
  on conflict (bucket_key, window_start)
  do update set hit_count = private.rate_buckets.hit_count + 1
  returning hit_count into new_hits;

  delete from private.rate_buckets
  where window_start < now() - interval '2 hours';

  return new_hits <= p_max_hits;
end;
$$;

revoke all on function private.consume_rate_limit(text, integer, integer) from public, anon, authenticated;

-- Atomic per-user quota & burst triggers using transaction-scoped advisory locks
-- Namespace IDs: 1001 = entries, 1002 = categories, 1003 = groups (zero cross-user blocking or deadlocks)
create or replace function public.enforce_entry_limits()
returns trigger
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  cfg private.system_config%rowtype;
  entry_total integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(1001, pg_catalog.hashtext(new.user_id::text));

  select * into cfg from private.system_config where id = 1;
  if cfg.protection_state = 'MAINTENANCE' then
    raise exception 'Service is temporarily in maintenance mode.' using errcode = '57014';
  end if;

  if coalesce(current_setting('app.bypass_entry_rate_limit', true), '') <> '1' then
    if not private.consume_rate_limit('entry:' || new.user_id::text, 60, 30) then
      raise exception 'Rate limit exceeded: max 30 entries per minute.' using errcode = 'P0001';
    end if;
  end if;

  select count(*)::integer into entry_total from public.entries where user_id = new.user_id;
  if entry_total >= 5000 then
    raise exception 'Maximum entry quota (5,000) reached for this account.' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_entry_limits() from public, anon, authenticated;
create trigger trg_enforce_entry_limits before insert on public.entries for each row execute function public.enforce_entry_limits();

create or replace function public.enforce_category_limits()
returns trigger
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  cat_total integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(1002, pg_catalog.hashtext(new.user_id::text));

  select count(*)::integer into cat_total from public.categories where user_id = new.user_id;
  if cat_total >= 100 then
    raise exception 'Maximum category quota (100) reached for this account.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_category_limits() from public, anon, authenticated;
create trigger trg_enforce_category_limits before insert on public.categories for each row execute function public.enforce_category_limits();

create or replace function public.enforce_group_limits()
returns trigger
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  grp_total integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(1003, pg_catalog.hashtext(new.user_id::text));

  select count(*)::integer into grp_total from public.groups where user_id = new.user_id;
  if grp_total >= 30 then
    raise exception 'Maximum group quota (30) reached for this account.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_group_limits() from public, anon, authenticated;
create trigger trg_enforce_group_limits before insert on public.groups for each row execute function public.enforce_group_limits();

create or replace function public.claim_invite_for_signup(p_email text, p_code text)
returns boolean
language plpgsql
security definer
set search_path = private, extensions, pg_temp
as $$
declare
  norm_email text;
  e_hash text;
  c_hash text;
  inv_id uuid;
begin
  norm_email := lower(trim(coalesce(p_email, '')));
  if norm_email = '' or length(norm_email) > 254 or length(trim(coalesce(p_code, ''))) < 8 then
    return false;
  end if;

  e_hash := encode(digest(norm_email, 'sha256'), 'hex');
  if not private.consume_rate_limit('invite:' || e_hash, 900, 5) then
    raise exception 'Too many invite verification attempts. Wait 15 minutes.' using errcode = 'P0001';
  end if;

  c_hash := encode(digest(trim(p_code), 'sha256'), 'hex');

  select id into inv_id
  from private.invite_codes
  where code_hash = c_hash and used_at is null and expires_at > now()
  for update;

  if inv_id is null then
    return false;
  end if;

  insert into private.invite_claims (email_hash, invite_id, expires_at)
  values (e_hash, inv_id, now() + interval '15 minutes')
  on conflict (email_hash)
  do update set invite_id = excluded.invite_id, expires_at = excluded.expires_at;

  return true;
end;
$$;

revoke all on function public.claim_invite_for_signup(text, text) from public;
grant execute on function public.claim_invite_for_signup(text, text) to anon, authenticated;

-- Fail-closed Before User Created Auth Hook:
-- Rejects all non-Google signups and rejects missing, invalid, or unverified email flags
create or replace function public.before_user_created_hook(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = private, auth, extensions, pg_temp
as $$
declare
  cfg private.system_config%rowtype;
  provider text;
  explicitly_unverified boolean;
  email_verified boolean;
  user_email text;
  user_count integer;
  e_hash text;
  claimed_inv_id uuid;
begin
  provider := lower(trim(coalesce(event->'user'->'app_metadata'->>'provider', '')));
  user_email := lower(trim(coalesce(event->'user'->>'email', '')));

  explicitly_unverified :=
    lower(trim(coalesce(event->'user'->'user_metadata'->>'email_verified', ''))) = 'false'
    or lower(trim(coalesce(event->'user'->'identities'->0->'identity_data'->>'email_verified', ''))) = 'false';

  email_verified :=
    not explicitly_unverified
    and (
      lower(trim(coalesce(event->'user'->'user_metadata'->>'email_verified', ''))) = 'true'
      or lower(trim(coalesce(event->'user'->'identities'->0->'identity_data'->>'email_verified', ''))) = 'true'
      or nullif(trim(coalesce(event->'user'->>'email_confirmed_at', '')), '') is not null
    );

  if provider <> 'google' or not email_verified or user_email = '' then
    return jsonb_build_object(
      'error', jsonb_build_object('http_code', 403, 'message', 'New registrations require a verified Google account.')
    );
  end if;

  select * into cfg from private.system_config where id = 1 for update;

  if cfg.protection_state in ('RESTRICTED', 'MAINTENANCE') or cfg.manual_registration_closed then
    return jsonb_build_object(
      'error', jsonb_build_object('http_code', 403, 'message', 'New registrations are currently paused.')
    );
  end if;

  select count(*)::integer into user_count from auth.users;

  if user_count >= cfg.max_users then
    insert into private.admin_events (severity, event_type, details)
    values ('critical', 'registration_cap_reached', 'Blocked new registration at ' || user_count || '/' || cfg.max_users);
    return jsonb_build_object(
      'error', jsonb_build_object('http_code', 403, 'message', 'Registration capacity reached.')
    );
  end if;

  if user_count >= cfg.invite_threshold or cfg.manual_invite_only then
    e_hash := encode(digest(user_email, 'sha256'), 'hex');
    delete from private.invite_claims where expires_at <= now();

    select ic.invite_id into claimed_inv_id
    from private.invite_claims ic
    join private.invite_codes code on code.id = ic.invite_id
    where ic.email_hash = e_hash and ic.expires_at > now() and code.used_at is null and code.expires_at > now()
    for update of code;

    if claimed_inv_id is null then
      return jsonb_build_object(
        'error', jsonb_build_object('http_code', 403, 'message', 'Registration is currently invite-only. Enter a valid invite code first.')
      );
    end if;

    update private.invite_codes set used_email_hash = e_hash, used_at = now() where id = claimed_inv_id;
    delete from private.invite_claims where email_hash = e_hash;
  end if;

  if user_count + 1 >= cfg.warn_threshold then
    insert into private.admin_events (severity, event_type, details)
    values ('warning', 'registration_threshold_warning', 'Registered user count reached ' || (user_count + 1) || '/' || cfg.max_users);
  end if;

  return jsonb_build_object();
end;
$$;

revoke all on function public.before_user_created_hook(jsonb) from public, anon, authenticated;
grant execute on function public.before_user_created_hook(jsonb) to supabase_auth_admin;

-- -----------------------------------------------------------------------------
-- 5. APPLICATION, BULK MIGRATION & ADMIN OPERATIONS RPCS
-- -----------------------------------------------------------------------------
create or replace function public.get_app_availability()
returns jsonb
language plpgsql
stable
security definer
set search_path = private, auth, pg_temp
as $$
declare
  cfg private.system_config%rowtype;
  cnt integer;
  reg_mode text;
begin
  select * into cfg from private.system_config where id = 1;
  select count(*)::integer into cnt from auth.users;

  if cfg.protection_state in ('RESTRICTED', 'MAINTENANCE') or cfg.manual_registration_closed or cnt >= cfg.max_users then
    reg_mode := 'closed';
  elsif cfg.manual_invite_only or cnt >= cfg.invite_threshold then
    reg_mode := 'invite_only';
  else
    reg_mode := 'open';
  end if;

  return jsonb_build_object(
    'state', cfg.protection_state,
    'registration_mode', reg_mode,
    'maintenance_message', cfg.maintenance_message
  );
end;
$$;

revoke all on function public.get_app_availability() from public;
grant execute on function public.get_app_availability() to anon, authenticated;

create or replace function public.export_user_entries_range(p_start date, p_end date)
returns setof public.entries
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
declare
  uid uuid := (select auth.uid());
  cfg private.system_config%rowtype;
begin
  if uid is null then raise exception 'Unauthorized' using errcode = '42501'; end if;

  select * into cfg from private.system_config where id = 1;
  if cfg.protection_state in ('RESTRICTED', 'MAINTENANCE') then
    raise exception 'Exports are temporarily paused due to high system load.' using errcode = 'P0001';
  end if;

  if not private.consume_rate_limit('export:' || uid::text, 3600, 5) then
    raise exception 'Export rate limit exceeded (max 5 per hour).' using errcode = 'P0001';
  end if;

  return query
  select * from public.entries
  where user_id = uid and entry_date between p_start and p_end
  order by entry_date desc, created_at desc
  limit 5000;
end;
$$;

revoke all on function public.export_user_entries_range(date, date) from public, anon;
grant execute on function public.export_user_entries_range(date, date) to authenticated;

create or replace function public.sys_get_overview()
returns jsonb
language plpgsql
security definer
set search_path = private, public, auth, pg_temp
as $$
declare
  cfg private.system_config%rowtype;
  user_cnt integer;
  entry_cnt bigint;
  db_bytes bigint;
  active_conns integer;
  events_json jsonb;
  invites_json jsonb;
begin
  perform private.require_admin();

  select * into cfg from private.system_config where id = 1;
  select count(*)::integer into user_cnt from auth.users;
  select count(*)::bigint into entry_cnt from public.entries;
  select pg_database_size(current_database())::bigint into db_bytes;
  select count(*)::integer into active_conns from pg_stat_activity where datname = current_database();

  select coalesce(jsonb_agg(e order by e.created_at desc), '[]'::jsonb) into events_json
  from (select id, severity, event_type, details, created_at from private.admin_events order by created_at desc limit 20) e;

  select coalesce(jsonb_agg(i order by i.created_at desc), '[]'::jsonb) into invites_json
  from (select id, used_at is not null as is_used, used_at, expires_at, created_at from private.invite_codes order by created_at desc limit 25) i;

  return jsonb_build_object(
    'registered_users', user_cnt,
    'max_users', cfg.max_users,
    'warn_threshold', cfg.warn_threshold,
    'invite_threshold', cfg.invite_threshold,
    'protection_state', cfg.protection_state,
    'manual_registration_closed', cfg.manual_registration_closed,
    'manual_invite_only', cfg.manual_invite_only,
    'maintenance_message', cfg.maintenance_message,
    'db_bytes', db_bytes,
    'db_limit_bytes', 524288000,
    'total_entries', entry_cnt,
    'active_connections', active_conns,
    'events', events_json,
    'invites', invites_json
  );
end;
$$;

revoke all on function public.sys_get_overview() from public, anon;
grant execute on function public.sys_get_overview() to authenticated;

create or replace function public.sys_update_policy(
  p_protection_state text,
  p_manual_closed boolean,
  p_manual_invite_only boolean,
  p_maintenance_message text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = private, pg_temp
as $$
begin
  perform private.require_admin();

  if p_protection_state not in ('NORMAL', 'WARNING', 'RESTRICTED', 'MAINTENANCE') then
    raise exception 'Invalid protection state' using errcode = '22023';
  end if;

  update private.system_config
  set protection_state = p_protection_state,
      manual_registration_closed = coalesce(p_manual_closed, false),
      manual_invite_only = coalesce(p_manual_invite_only, false),
      maintenance_message = left(coalesce(p_maintenance_message, ''), 280),
      updated_at = now()
  where id = 1;

  insert into private.admin_events (severity, event_type, details)
  values (
    case when p_protection_state in ('RESTRICTED', 'MAINTENANCE') then 'warning' else 'info' end,
    'policy_updated',
    'state=' || p_protection_state || ', closed=' || coalesce(p_manual_closed, false)::text || ', invite=' || coalesce(p_manual_invite_only, false)::text
  );

  return public.sys_get_overview();
end;
$$;

revoke all on function public.sys_update_policy(text, boolean, boolean, text) from public, anon;
grant execute on function public.sys_update_policy(text, boolean, boolean, text) to authenticated;

create or replace function public.sys_generate_invite(p_expires_hours integer default 72)
returns text
language plpgsql
security definer
set search_path = private, extensions, pg_temp
as $$
declare
  raw_code text;
  hours_clamped integer;
begin
  perform private.require_admin();
  hours_clamped := greatest(1, least(coalesce(p_expires_hours, 72), 720));
  raw_code := 'EF-' || upper(encode(gen_random_bytes(12), 'hex'));

  insert into private.invite_codes (code_hash, expires_at)
  values (encode(digest(raw_code, 'sha256'), 'hex'), now() + make_interval(hours => hours_clamped));

  insert into private.admin_events (severity, event_type, details)
  values ('info', 'invite_generated', 'Single-use invite created (expires in ' || hours_clamped || 'h)');

  return raw_code;
end;
$$;

revoke all on function public.sys_generate_invite(integer) from public, anon;
grant execute on function public.sys_generate_invite(integer) to authenticated;

create or replace function public.sys_list_users()
returns table (
  user_id uuid,
  display_name text,
  email text,
  entry_count bigint,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = private, public, pg_temp
as $$
begin
  perform private.require_admin();
  return query
  select p.id, p.display_name, p.email, count(e.id)::bigint, p.created_at
  from public.profiles p
  left join public.entries e on e.user_id = p.id
  group by p.id, p.display_name, p.email, p.created_at
  order by p.created_at desc
  limit 120;
end;
$$;

revoke all on function public.sys_list_users() from public, anon;
grant execute on function public.sys_list_users() to authenticated;

create or replace function public.import_legacy_entries(p_entries jsonb)
returns integer
language plpgsql
security definer
set search_path = public, private, auth, pg_temp
as $$
declare
  uid uuid := (select auth.uid());
  cfg private.system_config%rowtype;
  item jsonb;
  existing_cnt integer;
  batch_cnt integer;
  inserted_cnt integer := 0;
  v_date date;
  v_amount bigint;
  v_cat uuid;
  v_note text;
  v_key text;
  row_inserted integer;
begin
  if uid is null then raise exception 'Unauthorized' using errcode = '42501'; end if;
  if jsonb_typeof(p_entries) <> 'array' then raise exception 'Expected JSON array of entries.' using errcode = '22023'; end if;

  batch_cnt := jsonb_array_length(p_entries);
  if batch_cnt = 0 then return 0; end if;
  if batch_cnt > 500 then raise exception 'Import batch size exceeds 500 entries.' using errcode = '22023'; end if;

  perform pg_catalog.pg_advisory_xact_lock(1001, pg_catalog.hashtext(uid::text));

  select * into cfg from private.system_config where id = 1;
  if cfg.protection_state in ('RESTRICTED', 'MAINTENANCE') then
    raise exception 'Imports are temporarily paused.' using errcode = 'P0001';
  end if;

  if not private.consume_rate_limit('migration:' || uid::text, 3600, 10) then
    raise exception 'Too many migration batches. Try again shortly.' using errcode = 'P0001';
  end if;

  select count(*)::integer into existing_cnt from public.entries where user_id = uid;
  if existing_cnt + batch_cnt > 5000 then
    raise exception 'Import would exceed 5,000 entry account quota.' using errcode = 'P0001';
  end if;

  perform set_config('app.bypass_entry_rate_limit', '1', true);

  for item in select value from jsonb_array_elements(p_entries) loop
    if jsonb_typeof(item) <> 'object' then
      raise exception 'Invalid entry object in migration payload.' using errcode = '22023';
    end if;

    v_date := (item->>'entry_date')::date;
    v_amount := (item->>'amount_paise')::bigint;
    v_cat := (item->>'category_id')::uuid;
    v_note := nullif(left(trim(coalesce(item->>'note', '')), 280), '');
    v_key := left(trim(coalesce(item->>'idempotency_key', '')), 64);

    if v_date is null or v_amount is null or v_cat is null or v_key = '' then
      raise exception 'Missing required fields in migration payload.' using errcode = '22023';
    end if;

    insert into public.entries (user_id, category_id, entry_date, amount_paise, note, idempotency_key)
    values (uid, v_cat, v_date, v_amount, v_note, v_key)
    on conflict (user_id, idempotency_key) do nothing;

    get diagnostics row_inserted = row_count;
    inserted_cnt := inserted_cnt + row_inserted;
  end loop;

  return inserted_cnt;
end;
$$;

revoke all on function public.import_legacy_entries(jsonb) from public, anon;
grant execute on function public.import_legacy_entries(jsonb) to authenticated;

COMMIT;

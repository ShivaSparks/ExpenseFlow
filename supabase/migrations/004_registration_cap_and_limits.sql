-- Migration 004: 100-User Registration Cap, Google-Only Public Signup Guard & Rate Limits
-- Rollback: supabase/rollbacks/rollback_004_registration_cap_and_limits.sql

-- 1. System Config & Resource Protection State (private schema only)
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

-- 2. Single-Use Hashed Invite Codes (for 95-99 user tier or manual invite mode)
create table private.invite_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  used_by uuid references auth.users(id) on delete set null,
  used_email_hash text,
  used_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- Temporary pre-OAuth invite claims bound to lowercase email SHA-256 hash (15m TTL)
create table private.invite_claims (
  email_hash text primary key,
  invite_id uuid not null references private.invite_codes(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  created_at timestamptz not null default now()
);

-- 3. Private Admin Audit / Warning Events
create table private.admin_events (
  id uuid primary key default gen_random_uuid(),
  severity text not null check (severity in ('info', 'warning', 'critical')),
  event_type text not null check (char_length(event_type) <= 64),
  details text not null check (char_length(details) <= 500),
  created_at timestamptz not null default now()
);

-- 4. Atomic Per-User / Per-Key Rate Limit Buckets
create table private.rate_buckets (
  bucket_key text not null,
  window_start timestamptz not null,
  hit_count integer not null default 1,
  primary key (bucket_key, window_start)
);

revoke all on all tables in schema private from public, anon, authenticated;

-- Helper: atomic rate limit counter (returns true if within limit)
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

  -- Opportunistic cleanup of old buckets (> 2 hours)
  delete from private.rate_buckets
  where window_start < now() - interval '2 hours';

  return new_hits <= p_max_hits;
end;
$$;

revoke all on function private.consume_rate_limit(text, integer, integer) from public, anon, authenticated;

-- 5. Database Triggers Enforcing Per-User Quotas & Rate Limits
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
  select * into cfg from private.system_config where id = 1;
  if cfg.protection_state = 'MAINTENANCE' then
    raise exception 'Service is temporarily in maintenance mode.' using errcode = '57014';
  end if;

  if coalesce(current_setting('app.bypass_entry_rate_limit', true), '') <> '1' then
    if not private.consume_rate_limit('entry:' || new.user_id::text, 60, 30) then
      raise exception 'Rate limit exceeded: max 30 entries per minute.' using errcode = 'P0001';
    end if;
  end if;

  select count(*)::integer into entry_total
  from public.entries
  where user_id = new.user_id;

  if entry_total >= 5000 then
    raise exception 'Maximum entry quota (5,000) reached for this account.' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_entry_limits() from public;
create trigger trg_enforce_entry_limits
  before insert on public.entries
  for each row execute function public.enforce_entry_limits();

create or replace function public.enforce_category_limits()
returns trigger
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  cat_total integer;
begin
  select count(*)::integer into cat_total
  from public.categories
  where user_id = new.user_id;

  if cat_total >= 100 then
    raise exception 'Maximum category quota (100) reached for this account.' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_category_limits() from public;
create trigger trg_enforce_category_limits
  before insert on public.categories
  for each row execute function public.enforce_category_limits();

create or replace function public.enforce_group_limits()
returns trigger
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  grp_total integer;
begin
  select count(*)::integer into grp_total
  from public.groups
  where user_id = new.user_id;

  if grp_total >= 30 then
    raise exception 'Maximum group quota (30) reached for this account.' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_group_limits() from public;
create trigger trg_enforce_group_limits
  before insert on public.groups
  for each row execute function public.enforce_group_limits();

-- 6. Pre-OAuth Invite Claim RPC (Used ONLY when user count is 95-99 or invite-only is active)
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
  where code_hash = c_hash
    and used_at is null
    and expires_at > now()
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

-- 7. Supabase "Before User Created" Postgres Auth Hook
-- Configure in Supabase Dashboard -> Authentication -> Hooks -> Before User Created:
--   pg-functions://postgres/public/before_user_created_hook
create or replace function public.before_user_created_hook(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = private, auth, extensions, pg_temp
as $$
declare
  cfg private.system_config%rowtype;
  provider text;
  email_verified boolean;
  user_email text;
  new_user_id uuid;
  user_count integer;
  e_hash text;
  claimed_inv_id uuid;
begin
  provider := coalesce(event->'user'->'app_metadata'->>'provider', '');
  email_verified := coalesce(
    (event->'user'->'user_metadata'->>'email_verified')::boolean,
    (event->'user'->'identities'->0->'identity_data'->>'email_verified')::boolean,
    true
  );
  user_email := lower(trim(coalesce(event->'user'->>'email', '')));
  new_user_id := nullif(event->'user'->>'id', '')::uuid;

  -- Enforce Google OAuth ONLY for all public registrations (blocks email/password signup API calls)
  if provider <> 'google' or not email_verified or user_email = '' then
    return jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', 403,
        'message', 'New registrations require Google sign-in.'
      )
    );
  end if;

  -- Serialize concurrent signups to prevent racing past the 100-user cap
  select * into cfg
  from private.system_config
  where id = 1
  for update;

  if cfg.protection_state in ('RESTRICTED', 'MAINTENANCE') or cfg.manual_registration_closed then
    return jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', 403,
        'message', 'New registrations are currently paused.'
      )
    );
  end if;

  select count(*)::integer into user_count from auth.users;

  if user_count >= cfg.max_users then
    insert into private.admin_events (severity, event_type, details)
    values ('critical', 'registration_cap_reached', 'Blocked new registration at ' || user_count || '/' || cfg.max_users);

    return jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', 403,
        'message', 'Registration capacity reached.'
      )
    );
  end if;

  -- Invite-only gating between 95 and 99 (or manual override)
  if user_count >= cfg.invite_threshold or cfg.manual_invite_only then
    e_hash := encode(digest(user_email, 'sha256'), 'hex');
    delete from private.invite_claims where expires_at <= now();

    select ic.invite_id into claimed_inv_id
    from private.invite_claims ic
    join private.invite_codes code on code.id = ic.invite_id
    where ic.email_hash = e_hash
      and ic.expires_at > now()
      and code.used_at is null
      and code.expires_at > now()
    for update of code;

    if claimed_inv_id is null then
      return jsonb_build_object(
        'error', jsonb_build_object(
          'http_code', 403,
          'message', 'Registration is currently invite-only. Enter a valid invite code first.'
        )
      );
    end if;

    -- Mark invite consumed before auth.users row exists (avoids FK violation before insert)
    update private.invite_codes
    set used_email_hash = e_hash, used_at = now()
    where id = claimed_inv_id;

    delete from private.invite_claims where email_hash = e_hash;
  end if;

  -- Log warning when crossing 80-94 threshold
  if user_count + 1 >= cfg.warn_threshold then
    insert into private.admin_events (severity, event_type, details)
    values ('warning', 'registration_threshold_warning', 'Registered user count reached ' || (user_count + 1) || '/' || cfg.max_users);
  end if;

  return jsonb_build_object();
end;
$$;

revoke all on function public.before_user_created_hook(jsonb) from public, anon, authenticated;
grant execute on function public.before_user_created_hook(jsonb) to supabase_auth_admin;

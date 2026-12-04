-- Migration 005: Public App Status, Safe Bulk Migration, Analytics & Private Superuser RPCs
-- Rollback: supabase/rollbacks/rollback_005_rpc_analytics_and_ops.sql

-- 1. Public Availability Status (exposes ONLY state & registration mode; NEVER counts or admin info)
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

  if cfg.protection_state in ('RESTRICTED', 'MAINTENANCE')
     or cfg.manual_registration_closed
     or cnt >= cfg.max_users then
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

-- 2. Rate-Limited User Data Export (5/hr, max 5000 entries)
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
  if uid is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select * into cfg from private.system_config where id = 1;
  if cfg.protection_state in ('RESTRICTED', 'MAINTENANCE') then
    raise exception 'Exports are temporarily paused due to high system load.' using errcode = 'P0001';
  end if;

  if not private.consume_rate_limit('export:' || uid::text, 3600, 5) then
    raise exception 'Export rate limit exceeded (max 5 per hour).' using errcode = 'P0001';
  end if;

  return query
  select *
  from public.entries
  where user_id = uid
    and entry_date between p_start and p_end
  order by entry_date desc, created_at desc
  limit 5000;
end;
$$;

revoke all on function public.export_user_entries_range(date, date) from public, anon;
grant execute on function public.export_user_entries_range(date, date) to authenticated;

-- 3. Private Superuser RPCs (EVERY function enforces private.require_admin())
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
  select count(*)::integer into active_conns
  from pg_stat_activity
  where datname = current_database();

  select coalesce(jsonb_agg(e order by e.created_at desc), '[]'::jsonb)
  into events_json
  from (
    select id, severity, event_type, details, created_at
    from private.admin_events
    order by created_at desc
    limit 20
  ) e;

  select coalesce(jsonb_agg(i order by i.created_at desc), '[]'::jsonb)
  into invites_json
  from (
    select id, used_at is not null as is_used, used_at, expires_at, created_at
    from private.invite_codes
    order by created_at desc
    limit 25
  ) i;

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
    'state=' || p_protection_state || ', closed=' || p_manual_closed || ', invite=' || p_manual_invite_only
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
  values (
    encode(digest(raw_code, 'sha256'), 'hex'),
    now() + make_interval(hours => hours_clamped)
  );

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
  select
    p.id as user_id,
    p.display_name,
    p.email,
    count(e.id)::bigint as entry_count,
    p.created_at
  from public.profiles p
  left join public.entries e on e.user_id = p.id
  group by p.id, p.display_name, p.email, p.created_at
  order by p.created_at desc
  limit 120;
end;
$$;

revoke all on function public.sys_list_users() from public, anon;
grant execute on function public.sys_list_users() to authenticated;

-- 4. Atomic Bulk Legacy IndexedDB Import RPC (deduplicated via idempotency_key, quota-enforced)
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
  if uid is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  if jsonb_typeof(p_entries) <> 'array' then
    raise exception 'Expected JSON array of entries.' using errcode = '22023';
  end if;

  batch_cnt := jsonb_array_length(p_entries);
  if batch_cnt = 0 then
    return 0;
  end if;
  if batch_cnt > 500 then
    raise exception 'Import batch size exceeds 500 entries.' using errcode = '22023';
  end if;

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
    v_date := (item->>'entry_date')::date;
    v_amount := (item->>'amount_paise')::bigint;
    v_cat := (item->>'category_id')::uuid;
    v_note := nullif(left(trim(coalesce(item->>'note', '')), 280), '');
    v_key := left(trim(coalesce(item->>'idempotency_key', '')), 64);

    if v_key = '' then
      raise exception 'Missing idempotency_key in migration payload.' using errcode = '22023';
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

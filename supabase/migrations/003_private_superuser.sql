-- Migration 003: Private Undisclosed Single Superuser Schema & Auth Guard
-- Rollback: supabase/rollbacks/rollback_003_private_superuser.sql
--
-- IMPORTANT PROVISIONING NOTE (Out-of-Band):
-- Never expose this schema in PostgREST, never embed admin emails/UUIDs in frontend code,
-- and never grant INSERT/UPDATE/DELETE to authenticated users.
-- After signing in once with your single Google account, run in Supabase SQL Editor:
--   insert into private.app_admins (singleton, user_id)
--   values (true, '<YOUR-IMMUTABLE-SUPABASE-AUTH-USER-UUID>');

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Singleton lock table: mathematically impossible for more than 1 superuser row to exist
create table private.app_admins (
  singleton boolean primary key default true check (singleton = true),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

revoke all on table private.app_admins from public, anon, authenticated;

-- Server-side authorization guard used inside every administrative RPC
create or replace function private.require_admin()
returns void
language plpgsql
security definer
set search_path = private, auth, pg_temp
as $$
begin
  if auth.uid() is null or not exists (
    select 1
    from private.app_admins
    where user_id = (select auth.uid())
  ) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
end;
$$;

revoke all on function private.require_admin() from public, anon, authenticated;

-- Silent boolean probe for authenticated UI check: returns false for all ordinary users
create or replace function public.sys_check_access()
returns boolean
language sql
stable
security definer
set search_path = private, auth, pg_temp
as $$
  select case
    when auth.uid() is null then false
    else exists (
      select 1
      from private.app_admins
      where user_id = (select auth.uid())
    )
  end;
$$;

revoke all on function public.sys_check_access() from public, anon;
grant execute on function public.sys_check_access() to authenticated;

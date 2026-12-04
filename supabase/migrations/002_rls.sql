-- Migration 002: Strict Row Level Security & New-User Default Seeding
-- Rollback: supabase/rollbacks/rollback_002_rls.sql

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

-- PROFILES: Authenticated users can view & update only safe fields of their own profile
revoke insert, delete, update on public.profiles from authenticated;
grant select, update (display_name, avatar_url, theme) on public.profiles to authenticated;

create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- GROUPS
grant select, insert, update, delete on public.groups to authenticated;

create policy "groups_select_own" on public.groups
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "groups_insert_own" on public.groups
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "groups_update_own" on public.groups
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "groups_delete_own" on public.groups
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- CATEGORIES
grant select, insert, update, delete on public.categories to authenticated;

create policy "categories_select_own" on public.categories
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "categories_insert_own" on public.categories
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "categories_update_own" on public.categories
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "categories_delete_own" on public.categories
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ENTRIES
grant select, insert, update, delete on public.entries to authenticated;

create policy "entries_select_own" on public.entries
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "entries_insert_own" on public.entries
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "entries_update_own" on public.entries
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "entries_delete_own" on public.entries
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- MONTHLY BUDGETS
grant select, insert, update, delete on public.monthly_budgets to authenticated;

create policy "monthly_budgets_select_own" on public.monthly_budgets
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "monthly_budgets_insert_own" on public.monthly_budgets
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "monthly_budgets_update_own" on public.monthly_budgets
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "monthly_budgets_delete_own" on public.monthly_budgets
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- USER SETTINGS
grant select, insert, update on public.user_settings to authenticated;

create policy "user_settings_select_own" on public.user_settings
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "user_settings_insert_own" on public.user_settings
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "user_settings_update_own" on public.user_settings
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Prevent ownership transfer on UPDATE across all user-owned tables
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

create trigger trg_groups_immutable_owner
  before update on public.groups
  for each row execute function public.enforce_immutable_user_id();

create trigger trg_categories_immutable_owner
  before update on public.categories
  for each row execute function public.enforce_immutable_user_id();

create trigger trg_entries_immutable_owner
  before update on public.entries
  for each row execute function public.enforce_immutable_user_id();

create trigger trg_monthly_budgets_immutable_owner
  before update on public.monthly_budgets
  for each row execute function public.enforce_immutable_user_id();

-- Automatically provision default profile, settings, groups & categories on first signup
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

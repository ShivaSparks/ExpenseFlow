-- Rollback for Migration 002 (drops RLS policies, seed trigger & owner guard)
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();

drop trigger if exists trg_groups_immutable_owner on public.groups;
drop trigger if exists trg_categories_immutable_owner on public.categories;
drop trigger if exists trg_entries_immutable_owner on public.entries;
drop trigger if exists trg_monthly_budgets_immutable_owner on public.monthly_budgets;
drop function if exists public.enforce_immutable_user_id();

drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "groups_select_own" on public.groups;
drop policy if exists "groups_insert_own" on public.groups;
drop policy if exists "groups_update_own" on public.groups;
drop policy if exists "groups_delete_own" on public.groups;
drop policy if exists "categories_select_own" on public.categories;
drop policy if exists "categories_insert_own" on public.categories;
drop policy if exists "categories_update_own" on public.categories;
drop policy if exists "categories_delete_own" on public.categories;
drop policy if exists "entries_select_own" on public.entries;
drop policy if exists "entries_insert_own" on public.entries;
drop policy if exists "entries_update_own" on public.entries;
drop policy if exists "entries_delete_own" on public.entries;
drop policy if exists "monthly_budgets_select_own" on public.monthly_budgets;
drop policy if exists "monthly_budgets_insert_own" on public.monthly_budgets;
drop policy if exists "monthly_budgets_update_own" on public.monthly_budgets;
drop policy if exists "monthly_budgets_delete_own" on public.monthly_budgets;
drop policy if exists "user_settings_select_own" on public.user_settings;
drop policy if exists "user_settings_insert_own" on public.user_settings;
drop policy if exists "user_settings_update_own" on public.user_settings;

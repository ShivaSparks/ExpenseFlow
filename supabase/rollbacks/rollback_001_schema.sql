-- Rollback for Migration 001 (drops multi-tenant public tables & helper)
drop table if exists public.user_settings cascade;
drop table if exists public.monthly_budgets cascade;
drop table if exists public.entries cascade;
drop table if exists public.categories cascade;
drop table if exists public.groups cascade;
drop table if exists public.profiles cascade;
drop function if exists public.touch_updated_at() cascade;

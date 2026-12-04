-- Rollback for Migration 005
drop function if exists public.import_legacy_entries(jsonb);
drop function if exists public.sys_list_users();
drop function if exists public.sys_generate_invite(integer);
drop function if exists public.sys_update_policy(text, boolean, boolean, text);
drop function if exists public.sys_get_overview();
drop function if exists public.export_user_entries_range(date, date);
drop function if exists public.get_app_availability();

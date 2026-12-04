-- Rollback for Migration 003 (removes private superuser schema & check function)
drop function if exists public.sys_check_access();
drop schema if exists private cascade;

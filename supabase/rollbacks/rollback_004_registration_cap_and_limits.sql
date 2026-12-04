-- Rollback for Migration 004
drop function if exists public.before_user_created_hook(jsonb);
drop function if exists public.claim_invite_for_signup(text, text);

drop trigger if exists trg_enforce_entry_limits on public.entries;
drop function if exists public.enforce_entry_limits();

drop trigger if exists trg_enforce_category_limits on public.categories;
drop function if exists public.enforce_category_limits();

drop trigger if exists trg_enforce_group_limits on public.groups;
drop function if exists public.enforce_group_limits();

drop function if exists private.consume_rate_limit(text, integer, integer);

drop table if exists private.rate_buckets cascade;
drop table if exists private.admin_events cascade;
drop table if exists private.invite_claims cascade;
drop table if exists private.invite_codes cascade;
drop table if exists private.system_config cascade;

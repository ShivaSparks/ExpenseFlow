-- =============================================================================
-- ExpenseFLOW Pre-Launch Security & Isolation Verification Suite
-- Run inside a transaction in Supabase SQL Editor or psql before opening access.
-- Ends cleanly with ROLLBACK so zero synthetic test rows are persisted.
-- =============================================================================

BEGIN;

-- Create two synthetic test users in auth.users via Google provider
INSERT INTO auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) VALUES
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-1111-1111-111111111111',
    'authenticated', 'authenticated', 'alice.test@example.com', '',
    now(), '{"provider":"google","providers":["google"]}', '{"name":"Alice"}', now(), now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '22222222-2222-2222-2222-222222222222',
    'authenticated', 'authenticated', 'bob.test@example.com', '',
    now(), '{"provider":"google","providers":["google"]}', '{"name":"Bob"}', now(), now()
  );

-- Assert handle_new_user seeded profiles cleanly
DO $$
DECLARE
  v_cnt int;
BEGIN
  SELECT count(*) INTO v_cnt FROM public.profiles WHERE id IN (
    '11111111-1111-1111-1111-111111111111',
    '22222222-2222-2222-2222-222222222222'
  );
  IF v_cnt <> 2 THEN
    RAISE EXCEPTION 'Expected 2 seeded profiles, got %', v_cnt;
  END IF;
END $$;

-- Seed deterministic Alice group & category (UUIDs) for isolation tests
INSERT INTO public.groups (id, user_id, name, color)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', '11111111-1111-1111-1111-111111111111', 'Secret', '#ABCDEF');

INSERT INTO public.categories (id, user_id, group_id, name, icon, lumpy)
VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'SecretCat', 'tag', false);

-- Scenario 1: Alice inserts an entry; Bob cannot read/update/delete Alice's data
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);

INSERT INTO public.entries (id, user_id, entry_date, amount_paise, category_id, note)
VALUES ('cccccccc-cccc-cccc-cccc-ccccccccccc1', '11111111-1111-1111-1111-111111111111', '2026-12-01', 25000, 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'Lunch');

SELECT set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);

DO $$
DECLARE
  v_seen int;
BEGIN
  SELECT count(*) INTO v_seen FROM public.entries WHERE id = 'cccccccc-cccc-cccc-cccc-ccccccccccc1';
  IF v_seen <> 0 THEN
    RAISE EXCEPTION 'ISOLATION FAILURE: Bob saw Alice entry!';
  END IF;
END $$;

-- Scenario 2: Cross-tenant FK check on entries (Bob references Alice's category)
DO $$
BEGIN
  INSERT INTO public.entries (id, user_id, entry_date, amount_paise, category_id)
  VALUES ('cccccccc-cccc-cccc-cccc-ccccccccccc2', '22222222-2222-2222-2222-222222222222', '2026-12-01', 1000, 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1');
  RAISE EXCEPTION 'COMPOSITE FK FAILURE: Bob attached entry to Alice category!';
EXCEPTION
  WHEN foreign_key_violation THEN NULL;
END $$;

-- Scenario 2b: Cross-tenant FK check on monthly_budgets duels (Bob references Alice's category/group)
DO $$
DECLARE
  bob_cat uuid;
BEGIN
  SELECT id INTO bob_cat FROM public.categories WHERE user_id = '22222222-2222-2222-2222-222222222222' LIMIT 1;
  INSERT INTO public.monthly_budgets (user_id, month_key, budget_paise, duel_title, duel_target_type, duel_left_id, duel_right_id)
  VALUES ('22222222-2222-2222-2222-222222222222', '2026-12', 500000, 'Spoof Duel', 'categories', bob_cat, 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1');
  RAISE EXCEPTION 'DUEL FK FAILURE: Bob referenced Alice category in monthly_budgets!';
EXCEPTION
  WHEN foreign_key_violation THEN NULL;
END $$;

-- Scenario 3: Ordinary authenticated user cannot access sys_get_overview() and gets false on sys_check_access()
DO $$
BEGIN
  PERFORM public.sys_get_overview();
  RAISE EXCEPTION 'PRIVILEGE ESCALATION: Ordinary user called sys_get_overview!';
EXCEPTION
  WHEN insufficient_privilege THEN NULL;
END $$;

DO $$
DECLARE
  v_ok boolean;
BEGIN
  SELECT public.sys_check_access() INTO v_ok;
  IF v_ok IS NOT FALSE THEN
    RAISE EXCEPTION 'PRIVILEGE FAILURE: Ordinary user got sys_check_access = true!';
  END IF;
END $$;

-- Scenario 3b: Singleton superuser constraint rejects a second admin row
RESET ROLE;
DO $$
BEGIN
  INSERT INTO private.app_admins (singleton, user_id)
  VALUES (true, '11111111-1111-1111-1111-111111111111')
  ON CONFLICT DO NOTHING;

  INSERT INTO private.app_admins (singleton, user_id)
  VALUES (true, '22222222-2222-2222-2222-222222222222');
  RAISE EXCEPTION 'SINGLETON FAILURE: Allowed second superuser row!';
EXCEPTION
  WHEN unique_violation THEN NULL;
END $$;

-- Scenario 4: Hook blocks direct email/password signup & unverified/missing Google verification (fail-closed)
DO $$
DECLARE
  v_res jsonb;
BEGIN
  v_res := public.before_user_created_hook(jsonb_build_object(
    'user', jsonb_build_object(
      'email', 'spammer@example.com',
      'app_metadata', jsonb_build_object('provider', 'email')
    )
  ));
  IF coalesce((v_res->'error'->>'http_code')::int, 200) <> 403 THEN
    RAISE EXCEPTION 'HOOK FAILURE: Email/password signup was not rejected: %', v_res;
  END IF;

  v_res := public.before_user_created_hook(jsonb_build_object(
    'user', jsonb_build_object(
      'email', 'unverified@gmail.com',
      'app_metadata', jsonb_build_object('provider', 'google')
    )
  ));
  IF coalesce((v_res->'error'->>'http_code')::int, 200) <> 403 THEN
    RAISE EXCEPTION 'HOOK FAILURE: Missing email_verified was not failed closed: %', v_res;
  END IF;
END $$;

-- Scenario 5: Hook enforces user cap for verified Google registrations
DO $$
DECLARE
  v_res jsonb;
  v_existing integer;
BEGIN
  SELECT count(*)::integer INTO v_existing FROM auth.users;
  UPDATE private.system_config SET max_users = v_existing WHERE id = 1;

  v_res := public.before_user_created_hook(jsonb_build_object(
    'user', jsonb_build_object(
      'email', 'third@gmail.com',
      'app_metadata', jsonb_build_object('provider', 'google'),
      'user_metadata', jsonb_build_object('email_verified', 'true')
    )
  ));
  IF coalesce((v_res->'error'->>'http_code')::int, 200) <> 403 THEN
    RAISE EXCEPTION 'CAP FAILURE: Registration above max_users was not blocked: %', v_res;
  END IF;
END $$;

ROLLBACK;

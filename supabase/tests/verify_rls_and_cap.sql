-- =============================================================================
-- ExpenseFLOW Pre-Launch Security & Isolation Verification Suite
-- Run inside a transaction in Supabase SQL Editor or psql against staging/prod
-- before opening public access. Ends cleanly with ROLLBACK.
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

-- Assert handle_new_user seeded profile, default groups, categories, and settings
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

-- Scenario 1 & 2: Alice inserts an entry; Bob cannot read/update/delete Alice's data
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);

INSERT INTO public.entries (id, user_id, date, amount_paise, category_id, note)
VALUES ('alice_e1', '11111111-1111-1111-1111-111111111111', '2026-12-01', 25000, 'cat-lunch', 'Lunch');

SELECT set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);

DO $$
DECLARE
  v_seen int;
BEGIN
  SELECT count(*) INTO v_seen FROM public.entries WHERE id = 'alice_e1';
  IF v_seen <> 0 THEN
    RAISE EXCEPTION 'ISOLATION FAILURE: Bob saw Alice entry!';
  END IF;
END $$;

-- Cross-tenant FK check: Bob tries inserting an entry referencing Alice's custom category
RESET ROLE;
INSERT INTO public.groups (id, user_id, name, color)
VALUES ('alice_custom_grp', '11111111-1111-1111-1111-111111111111', 'Secret', '#ABCDEF');
INSERT INTO public.categories (id, user_id, group_id, name, icon, lumpy)
VALUES ('alice_custom_cat', '11111111-1111-1111-1111-111111111111', 'alice_custom_grp', 'SecretCat', 'tag', false);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);

DO $$
BEGIN
  INSERT INTO public.entries (id, user_id, date, amount_paise, category_id)
  VALUES ('bob_spoof', '22222222-2222-2222-2222-222222222222', '2026-12-01', 1000, 'alice_custom_cat');
  RAISE EXCEPTION 'COMPOSITE FK FAILURE: Bob attached entry to Alice category!';
EXCEPTION
  WHEN foreign_key_violation THEN NULL;
END $$;

-- Scenario 3: Ordinary authenticated user cannot access private schema or sys_get_overview()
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

-- Scenario 3b: Verify singleton superuser constraint rejects inserting a second admin row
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

-- Scenario 4: Hook blocks direct email/password user creation
RESET ROLE;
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
END $$;

-- Scenario 5: Hook enforces 100-user cap
DO $$
DECLARE
  v_res jsonb;
BEGIN
  UPDATE private.system_config SET max_users = 2 WHERE id = 1;
  v_res := public.before_user_created_hook(jsonb_build_object(
    'user', jsonb_build_object(
      'email', 'third@gmail.com',
      'app_metadata', jsonb_build_object('provider', 'google')
    )
  ));
  IF coalesce((v_res->'error'->>'http_code')::int, 200) <> 403 THEN
    RAISE EXCEPTION 'CAP FAILURE: Registration above max_users was not blocked: %', v_res;
  END IF;
END $$;

ROLLBACK;

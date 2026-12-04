# Initial Private Superuser Provisioning

ExpenseFLOW enforces **exactly one** private superuser (`private.app_admins.singleton = true`), never exposes that role in `public.*` tables or client code, and never auto-promotes the first registered user.

Follow these 5 steps to provision your own account safely:

1. **Apply database migrations (`001` through `005`):**
   Execute the files inside [`supabase/migrations/`](./migrations/) in order in the Supabase SQL Editor, and confirm [`supabase/migrations/003_private_superuser.sql`](./migrations/003_private_superuser.sql) created `private.app_admins`.

2. **Sign in with your Gmail via Google OAuth:**
   Open the deployed ExpenseFLOW **Create account** or **Login** screen and click **Continue with Google** using your Gmail account. Supabase creates a normal authenticated user (`auth.users`) with a default personal profile.

3. **Optionally set an Email + Password login:**
   While signed in, open the top-right avatar menu → **Set login password**, choose a password (10+ characters), and save it. This uses `supabase.auth.updateUser({ password })` — no custom password tables, no email verification, and if forgotten you can sign back in with Google to set a new one.

4. **Retrieve your immutable Supabase Auth User UUID:**
   In the Supabase Dashboard go to **Authentication → Users** (or run in SQL Editor):
   ```sql
   SELECT id, email, created_at
   FROM auth.users
   ORDER BY created_at ASC;
   ```
   Copy **only** your own UUID.

5. **Provision your UUID in `private.app_admins` (one-time out-of-band SQL):**
   ```sql
   INSERT INTO private.app_admins (singleton, user_id)
   VALUES (true, '<YOUR-IMMUTABLE-SUPABASE-USER-UUID>');
   ```
   - Attempting to insert a second row fails automatically due to the `singleton = true` primary key constraint.
   - Ordinary users querying `public.sys_check_access()` receive `false`, and calling any `sys_*` RPC fails cleanly with PostgreSQL `42501` (`insufficient_privilege`).
   - Once provisioned, reload ExpenseFLOW while signed in as your account and navigate to `/#ops` (or press `Shift+Alt+O`) to open the private operations panel.

# ExpenseFLOW Production Deployment Guide (₹0/Month)

This runbook deploys **ExpenseFLOW** as a multi-user personal finance app capped at **100 users** on **₹0/month** free-tier infrastructure:

- **Frontend Hosting & Headers:** Cloudflare Pages (Free)
- **Bot Protection:** Cloudflare Turnstile (Free)
- **PostgreSQL + Auth + RLS + Edge Function:** Supabase (Free)
- **CI Security & Build Gate:** GitHub Actions (`.github/workflows/ci.yml`)

---

## 1. Supabase Setup (Database, Auth & Hooks)

1. Create a free Supabase project and save:
   - Project URL (`VITE_SUPABASE_URL`)
   - Publishable anon key (`VITE_SUPABASE_PUBLISHABLE_KEY`)

2. Open **Supabase SQL Editor** and execute the migrations strictly in order:
   1. `supabase/migrations/001_schema.sql`
   2. `supabase/migrations/002_rls.sql`
   3. `supabase/migrations/003_private_superuser.sql`
   4. `supabase/migrations/004_registration_cap_and_limits.sql`
   5. `supabase/migrations/005_rpc_analytics_and_ops.sql`

   Verify all policies, tenant foreign keys, single-superuser lock, Google-only signup guard, and 100-user cap by running:
   - `supabase/tests/verify_rls_and_cap.sql` (executes inside `BEGIN; ... ROLLBACK;`).

3. Configure **Authentication**:
   - **Authentication → Sign In / Providers → Global Settings:** Keep **Allow new users to sign up = ON** (required so new Google OAuth users can register!). Public email/password registrations are blocked server-side inside `public.before_user_created_hook`.
   - **Authentication → Providers → Email:** Keep **Enable Email provider = ON** (so existing Google users can set/use an optional password), and turn **Confirm email = OFF** and **Secure password change / Secure email change = OFF** (no SMTP/verification emails).
   - **Authentication → Providers → Google:** Enable Google OAuth with your Google Cloud OAuth Client ID & Secret.
   - **Authentication → URL Configuration:** Set **Site URL** to your Cloudflare Pages URL (e.g. `https://expenseflow.pages.dev`) and add it under **Redirect URLs**.
   - **Authentication → Hooks → Before User Created:** Select PostgreSQL function:
     `pg-functions://postgres/public/before_user_created_hook`
   - **Authentication → Attack Protection (Bot Protection):** Enable **Cloudflare Turnstile** and paste your Turnstile Secret Key.

4. Deploy the account-deletion Edge Function (with Supabase CLI linked to your project):
   ```bash
   supabase secrets set ALLOWED_ORIGIN=https://your-app.pages.dev
   supabase functions deploy delete-account
   ```

---

## 2. Cloudflare Pages + Turnstile

1. In **Cloudflare Dashboard → Turnstile**, add a widget (`Managed` or `Non-Interactive`) for your Pages domain and copy the **Site Key** (`VITE_TURNSTILE_SITE_KEY`).
2. Push your repository to a **private GitHub repository** (`git check-ignore -v .env` ensures `.env` is excluded).
3. In **Cloudflare Pages → Create application → Connect to Git**:
   - Root directory: *(leave empty if repo root is `ExpenseFLOW`, or `ExpenseFLOW` if monorepo)*
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Environment variables (Production & Preview):
     - `VITE_SUPABASE_URL`
     - `VITE_SUPABASE_PUBLISHABLE_KEY`
     - `VITE_TURNSTILE_SITE_KEY`
4. Verify live HTTP security headers after deployment:
   - `public/_headers` enforces CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Cache-Control: no-store` on `/index.html`, `/sw.js`, and `/system-status.json`.

---

## 3. Initial Private Superuser Provisioning

Follow [`supabase/SETUP_SUPERUSER.md`](./supabase/SETUP_SUPERUSER.md) after deploying:

1. Temporarily set `manual_registration_closed = true` if you want to provision before opening access to friends.
2. Sign in once using **your own Gmail** via **Continue with Google**.
3. Copy your immutable user UUID from **Supabase Dashboard → Authentication → Users**.
4. Insert your single admin row in **Supabase SQL Editor**:
   ```sql
   INSERT INTO private.app_admins (singleton, user_id)
   VALUES (true, '<YOUR-AUTH-USER-UUID>');
   ```
5. Optionally open the top-right avatar menu → **Set login password** to also sign in with your Gmail + password.
6. Re-open registration (`manual_registration_closed = false`), sign in, and open `<your-url>/#ops` or press `Shift + Alt + O` to access your private operations view.

---

## 4. GitHub Actions CI & User-Managed Exports

In **GitHub Repository → Settings → Secrets and variables → Actions**:
- Variables (used by `.github/workflows/ci.yml`):
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_PUBLISHABLE_KEY`
  - `VITE_TURNSTILE_SITE_KEY`

ExpenseFLOW operates without automated database backups. Users manage their own independent backups via **Manage → Data** (`Export PDF Statement`, `CSV`, and `JSON Backup`).

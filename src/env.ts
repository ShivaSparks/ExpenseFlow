function getEnv(key: keyof ImportMetaEnv, fallback: string): string {
  const val = import.meta.env?.[key];
  return typeof val === 'string' && val.length > 0 ? val : fallback;
}

export const ENV = {
  APP_NAME: getEnv('VITE_APP_NAME', 'ExpenseFLOW'),
  DB_NAME: getEnv('VITE_DB_NAME', 'expenseflow_db'),
  CURRENCY: getEnv('VITE_CURRENCY', 'INR'),
  LOCALE: getEnv('VITE_LOCALE', 'en-IN'),
  DEFAULT_BUDGET_PAISE: Number(getEnv('VITE_DEFAULT_BUDGET_PAISE', '1000000')) || 1000000,
  DEFAULT_USER_NAME: getEnv('VITE_DEFAULT_USER_NAME', 'Student'),
  DEFAULT_USER_EMAIL: getEnv('VITE_DEFAULT_USER_EMAIL', 'local@expenseflow.app'),
  DEMO_ENABLED: false,
  SUPABASE_URL: getEnv('VITE_SUPABASE_URL', ''),
  SUPABASE_PUBLISHABLE_KEY: getEnv('VITE_SUPABASE_PUBLISHABLE_KEY', ''),
  TURNSTILE_SITE_KEY: getEnv('VITE_TURNSTILE_SITE_KEY', ''),
} as const;

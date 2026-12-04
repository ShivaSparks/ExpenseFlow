import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ENV } from '../env';

export const isSupabaseConfigured = Boolean(
  ENV.SUPABASE_URL &&
    ENV.SUPABASE_PUBLISHABLE_KEY &&
    ENV.SUPABASE_URL.startsWith('https://') &&
    !ENV.SUPABASE_URL.includes('your-project-ref') &&
    !ENV.SUPABASE_PUBLISHABLE_KEY.includes('your_key_here')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(ENV.SUPABASE_URL, ENV.SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'expenseflow_auth_session',
      },
    })
  : null;

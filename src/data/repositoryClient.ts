import { isSupabaseConfigured } from '../lib/supabase';
import { DexieExpenseRepository, LocalAuthService } from './dexieRepository';
import type { AuthService, ExpenseRepository } from './repository';
import { CloudAuthService, SupabaseExpenseRepository } from './supabaseRepository';

export const dexieExpenseRepository = new DexieExpenseRepository();
export const supabaseExpenseRepository = new SupabaseExpenseRepository();

export const expenseRepository: ExpenseRepository = isSupabaseConfigured
  ? supabaseExpenseRepository
  : dexieExpenseRepository;

export const authService: AuthService = isSupabaseConfigured
  ? new CloudAuthService()
  : new LocalAuthService();

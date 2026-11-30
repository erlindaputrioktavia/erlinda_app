// Tabel domain aplikasi (selaras dengan supabase/migrations/0001_init.sql)

export type TxType = 'income' | 'expense';
export type SourceType = 'dompet' | 'rekening' | 'e-wallet' | 'lainnya';
export type GoalType = 'dana_darurat' | 'tabungan' | 'lainnya';
export type AlertLevel = 'info' | 'warning' | 'danger';

export interface Profile {
  id: string;
  full_name: string | null;
  emergency_months: number;
  created_at: string;
}

export interface Source {
  id: string;
  user_id: string;
  name: string;
  type: SourceType;
  initial_balance: number;
  is_active: boolean;
  created_at: string;
}

export interface SourceBalance extends Source {
  balance: number;
}

export interface Category {
  id: string;
  name: string;
  type: TxType;
  sort_order: number;
}

export interface Transaction {
  id: string;
  user_id: string;
  source_id: string;
  category_id: string;
  type: TxType;
  amount: number;
  note: string | null;
  transaction_at: string;
  created_at: string;
}

export interface TransactionWithRefs extends Transaction {
  categories: { name: string } | null;
  sources: { name: string } | null;
}

export interface Budget {
  id: string;
  user_id: string;
  category_id: string | null;
  month: string;
  amount_limit: number;
  created_at: string;
  categories: { name: string } | null;
}

export interface Notification {
  id: string;
  user_id: string;
  budget_id: string;
  threshold: number;
  level: AlertLevel;
  message: string;
  is_read: boolean;
  created_at: string;
  budgets?: { month: string; amount_limit: number; categories: { name: string } | null } | null;
}

export interface SavingsGoal {
  id: string;
  user_id: string;
  name: string;
  type: GoalType;
  target_amount: number;
  deadline: string | null;
  created_at: string;
}

export interface SavingsContribution {
  id: string;
  user_id: string;
  goal_id: string;
  source_id: string;
  amount: number;
  note: string | null;
  contributed_at: string;
  created_at: string;
  savings_goals?: { name: string; type: GoalType } | null;
  sources?: { name: string } | null;
}

export interface FinancialHealth {
  monthly_income: number;
  emergency_min: number;
  emergency_max: number;
  emergency_target: number;
  emergency_saved: number;
  savings_target: number;
  savings_saved: number;
  stage: string;
  score: number;
}

export interface CashflowRow {
  month: number;
  income: number;
  expense: number;
}

export interface ExpenseDistributionRow {
  category: string;
  total: number;
  percentage: number;
}

export type ActionResult =
  | { ok: true; message?: string }
  | { ok: false; error: string; warning?: undefined }
  | { ok: false; error?: undefined; warning: string };

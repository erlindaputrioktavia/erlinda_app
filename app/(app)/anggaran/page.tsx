import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { BudgetManager, type BudgetRow } from '@/components/budget-manager';
import { AutoSubmitSelect } from '@/components/auto-submit-select';
import { lastMonthKeys, monthKeyWIB, monthLabel, monthStartISO, toNum } from '@/lib/format';
import type { Category, Notification } from '@/lib/types';

export default async function BudgetPage({
  searchParams,
}: {
  searchParams: { month?: string };
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const month =
    searchParams.month && /^\d{4}-\d{2}$/.test(searchParams.month)
      ? searchParams.month
      : monthKeyWIB();
  const monthStart = monthStartISO(month);

  // Batas bulan (zona Asia/Jakarta) untuk filter pengeluaran
  const [y, m] = month.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1) - 7 * 60 * 60 * 1000).toISOString();
  const end = new Date(Date.UTC(y, m, 1) - 7 * 60 * 60 * 1000).toISOString();

  const [budgetRes, catRes, expenseRes] = await Promise.all([
    supabase
      .from('budgets')
      .select('*, categories(name)')
      .eq('user_id', user.id)
      .eq('month', monthStart)
      .order('created_at'),
    supabase.from('categories').select('*').eq('type', 'expense').order('sort_order'),
    supabase
      .from('transactions')
      .select('amount, category_id')
      .eq('user_id', user.id)
      .eq('type', 'expense')
      .gte('transaction_at', start)
      .lt('transaction_at', end),
  ]);

  const budgets = (budgetRes.data ?? []) as Array<{
    id: string;
    category_id: string | null;
    month: string;
    amount_limit: number;
    categories: { name: string } | null;
  }>;
  const categories = (catRes.data ?? []) as Category[];
  const expenses = (expenseRes.data ?? []) as Array<{
    amount: number;
    category_id: string;
  }>;

  const totalSpent = expenses.reduce((sum, e) => sum + toNum(e.amount), 0);
  const spentByCategory = new Map<string, number>();
  for (const e of expenses) {
    const key = e.category_id;
    spentByCategory.set(key, (spentByCategory.get(key) ?? 0) + toNum(e.amount));
  }

  const rows: BudgetRow[] = budgets.map((b) => ({
    id: b.id,
    category_id: b.category_id,
    month: b.month.slice(0, 7),
    amount_limit: b.amount_limit,
    category_name: b.categories?.name ?? null,
    spent: b.category_id
      ? (spentByCategory.get(b.category_id) ?? 0)
      : totalSpent,
  }));

  // Riwayat notifikasi untuk anggaran bulan ini
  const budgetIds = budgets.map((b) => b.id);
  let notifications: Notification[] = [];
  if (budgetIds.length > 0) {
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .in('budget_id', budgetIds)
      .order('created_at', { ascending: false });
    notifications = (data ?? []) as Notification[];
  }

  const monthOptions = lastMonthKeys(12).map((k) => ({
    value: k,
    label: monthLabel(k),
  }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 md:text-2xl">Anggaran</h1>
        <p className="text-sm text-slate-500">
          Smart Spending Alert aktif otomatis saat pengeluaran mencapai 50%, 80%, 100%,
          dan lebih dari 100% anggaran.
        </p>
      </div>

      <div className="card flex flex-wrap items-end gap-3">
        <AutoSubmitSelect param="month" label="Bulan" value={month} options={monthOptions} />
      </div>

      <BudgetManager
        month={month}
        budgets={rows}
        categories={categories}
        notifications={notifications}
      />
    </div>
  );
}

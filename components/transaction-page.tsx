import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { TransactionManager } from '@/components/transaction-manager';
import { AutoSubmitSelect } from '@/components/auto-submit-select';
import {
  formatRupiah,
  lastMonthKeys,
  monthKeyRangeWIB,
  monthKeyWIB,
  monthLabel,
  toNum,
} from '@/lib/format';
import type { Category, Source, TransactionWithRefs, TxType } from '@/lib/types';

interface Props {
  type: TxType;
  searchParams: { month?: string; category?: string; source?: string };
}

export async function TransactionPage({ type, searchParams }: Props) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const isIncome = type === 'income';
  const month =
    searchParams.month && /^\d{4}-\d{2}$/.test(searchParams.month)
      ? searchParams.month
      : monthKeyWIB();

  const { start, end } = monthKeyRangeWIB(month);

  let txQuery = supabase
    .from('transactions')
    .select('*, categories(name), sources(name)')
    .eq('user_id', user.id)
    .eq('type', type)
    .gte('transaction_at', start)
    .lt('transaction_at', end)
    .order('transaction_at', { ascending: false });

  if (searchParams.category) txQuery = txQuery.eq('category_id', searchParams.category);
  if (searchParams.source) txQuery = txQuery.eq('source_id', searchParams.source);

  const [txRes, catRes, srcRes] = await Promise.all([
    txQuery,
    supabase.from('categories').select('*').eq('type', type).order('sort_order'),
    supabase.from('sources').select('*').order('created_at'),
  ]);

  const transactions = (txRes.data ?? []) as TransactionWithRefs[];
  const categories = (catRes.data ?? []) as Category[];
  const sources = (srcRes.data ?? []) as Source[];

  const total = transactions.reduce((sum, t) => sum + toNum(t.amount), 0);

  const monthOptions = lastMonthKeys(24).map((k) => ({ value: k, label: monthLabel(k) }));
  const categoryOptions = [
    { value: '', label: 'Semua kategori' },
    ...categories.map((c) => ({ value: c.id, label: c.name })),
  ];
  const sourceOptions = [
    { value: '', label: 'Semua sumber dana' },
    ...sources.map((s) => ({ value: s.id, label: s.name })),
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
          {isIncome ? 'Pemasukan' : 'Pengeluaran'}
        </h1>
        <p className="text-sm text-slate-500">
          Total pada filter ini:{' '}
          <span
            className={`font-semibold ${isIncome ? 'text-emerald-600' : 'text-red-600'}`}
          >
            {formatRupiah(total)}
          </span>
        </p>
      </div>

      {/* Filter */}
      <div className="card flex flex-wrap items-end gap-3">
        <AutoSubmitSelect
          param="month"
          label="Bulan"
          value={month}
          options={monthOptions}
        />
        <AutoSubmitSelect
          param="category"
          label="Kategori"
          value={searchParams.category ?? ''}
          options={categoryOptions}
        />
        <AutoSubmitSelect
          param="source"
          label="Sumber Dana"
          value={searchParams.source ?? ''}
          options={sourceOptions}
        />
      </div>

      <TransactionManager
        type={type}
        transactions={transactions}
        sources={sources}
        categories={categories}
      />
    </div>
  );
}

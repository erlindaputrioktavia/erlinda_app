import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { CashflowChart } from '@/components/charts/cashflow-chart';
import { ExpensePieChart } from '@/components/charts/expense-pie';
import { AutoSubmitSelect } from '@/components/auto-submit-select';
import {
  formatRupiah,
  lastMonthKeys,
  monthKeyRangeWIB,
  monthKeyWIB,
  monthLabel,
  toNum,
} from '@/lib/format';
import { healthLabel, STAGES } from '@/lib/constants';
import type { CashflowRow, ExpenseDistributionRow, FinancialHealth } from '@/lib/types';

function Stepper({ stage }: { stage: string }) {
  const currentIndex = STAGES.findIndex((s) => s.key === stage);
  return (
    <ol className="flex flex-wrap items-center gap-2">
      {STAGES.map((s, i) => {
        const done = i < currentIndex;
        const active = i === currentIndex;
        return (
          <li key={s.key} className="flex items-center gap-2">
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                active
                  ? 'bg-indigo-600 text-white'
                  : done
                    ? 'bg-emerald-500 text-white'
                    : 'bg-slate-200 text-slate-500'
              }`}
            >
              {done ? '✓' : i + 1}
            </span>
            <span
              className={`text-sm font-medium ${
                active ? 'text-indigo-700' : done ? 'text-emerald-600' : 'text-slate-500'
              }`}
            >
              {s.label}
            </span>
            {i < STAGES.length - 1 && <span className="text-slate-300">→</span>}
          </li>
        );
      })}
    </ol>
  );
}

export default async function AnalysisPage({
  searchParams,
}: {
  searchParams: { year?: string; month?: string };
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const currentYear = new Date().getFullYear();
  const year =
    searchParams.year && /^\d{4}$/.test(searchParams.year)
      ? Number(searchParams.year)
      : currentYear;
  const month =
    searchParams.month && /^\d{4}-\d{2}$/.test(searchParams.month)
      ? searchParams.month
      : monthKeyWIB();

  // Rasio bulan berjalan (komponen 20 poin skor)
  const { start: curStart, end: curEnd } = monthKeyRangeWIB(monthKeyWIB());

  const [healthRes, cashflowRes, distributionRes, monthTxRes] = await Promise.all([
    supabase.rpc('get_financial_health'),
    supabase.rpc('get_monthly_cashflow', { p_year: year }),
    supabase.rpc('get_expense_distribution', { p_month: `${month}-01` }),
    supabase
      .from('transactions')
      .select('type, amount')
      .eq('user_id', user.id)
      .gte('transaction_at', curStart)
      .lt('transaction_at', curEnd),
  ]);

  const health = ((healthRes.data ?? [])[0] ?? null) as FinancialHealth | null;
  const cashflow = (cashflowRes.data ?? []) as CashflowRow[];
  const distribution = (distributionRes.data ?? []) as ExpenseDistributionRow[];
  const monthTx = (monthTxRes.data ?? []) as Array<{ type: string; amount: number }>;

  const curIncome = monthTx
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + toNum(t.amount), 0);
  const curExpense = monthTx
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + toNum(t.amount), 0);
  const ratio =
    curIncome > 0 ? Math.min(1, Math.max(0, 1 - curExpense / curIncome)) : 0;

  const score = health?.score ?? 0;
  const label = healthLabel(score);

  const emProgress =
    toNum(health?.emergency_min ?? 0) > 0
      ? Math.min(1, toNum(health?.emergency_saved ?? 0) / toNum(health!.emergency_min))
      : 0;
  const svProgress =
    toNum(health?.savings_target ?? 0) > 0
      ? Math.min(1, toNum(health?.savings_saved ?? 0) / toNum(health!.savings_target))
      : 0;

  const yearOptions = [0, 1, 2, 3].map((i) => ({
    value: String(currentYear - i),
    label: String(currentYear - i),
  }));
  const monthOptions = lastMonthKeys(12).map((k) => ({
    value: k,
    label: monthLabel(k),
  }));

  const stageDescription: Record<string, string> = {
    dana_darurat:
      'Fokus utama Anda sekarang: kumpulkan dana darurat 3–6× pemasukan bulanan terlebih dahulu.',
    tabungan:
      'Dana darurat terpenuhi! Lanjutkan ke tabungan lanjutan (24× pemasukan bulanan).',
    investasi:
      'Dana darurat dan tabungan terpenuhi — tahap berikutnya Anda boleh mulai berinvestasi.',
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 md:text-2xl">Analisis</h1>
        <p className="text-sm text-slate-500">
          Kesehatan keuangan, arus kas tahunan, dan distribusi pengeluaran.
        </p>
      </div>

      {/* Financial Health Score */}
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Financial Health Score
            </h2>
            <p className="text-sm text-slate-500">Skor 0–100 dari tiga komponen di bawah</p>
          </div>
          <div className="text-right">
            <p className={`text-4xl font-extrabold tabular-nums ${label.color}`}>
              {score}
              <span className="text-lg font-semibold text-slate-400">/100</span>
            </p>
            <p className={`text-sm font-semibold ${label.color}`}>{label.label}</p>
          </div>
        </div>

        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full ${label.bg}`}
            style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
          />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              50 poin • Dana Darurat
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-800">
              {formatRupiah(toNum(health?.emergency_saved ?? 0))} /{' '}
              {formatRupiah(toNum(health?.emergency_min ?? 0))}
            </p>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${Math.round(emProgress * 100)}%` }}
              />
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              30 poin • Tabungan
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-800">
              {formatRupiah(toNum(health?.savings_saved ?? 0))} /{' '}
              {formatRupiah(toNum(health?.savings_target ?? 0))}
            </p>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-indigo-500"
                style={{ width: `${Math.round(svProgress * 100)}%` }}
              />
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              20 poin • Rasio Bulan Ini
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-800">
              Sisa {Math.round(ratio * 100)}% dari pemasukan
            </p>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-amber-500"
                style={{ width: `${Math.round(ratio * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Stepper tahap pengguna (FR-8.5) */}
      <div className="card">
        <h2 className="mb-1 text-base font-semibold text-slate-900">Tahap Anda</h2>
        <div className="overflow-x-auto py-2">
          <Stepper stage={health?.stage ?? 'dana_darurat'} />
        </div>
        <p className="mt-2 text-sm text-slate-600">
          {stageDescription[health?.stage ?? 'dana_darurat']}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Target dana darurat:{' '}
          {formatRupiah(toNum(health?.emergency_target ?? 0))} • Target tabungan:{' '}
          {formatRupiah(toNum(health?.savings_target ?? 0))} • Investasi dianjurkan setelah
          keduanya terpenuhi.
        </p>
      </div>

      {/* Bar chart arus kas */}
      <div className="card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Arus Kas Tahunan</h2>
            <p className="text-sm text-slate-500">
              12 bulan — pemasukan vs pengeluaran {year}
            </p>
          </div>
          <AutoSubmitSelect param="year" label="Tahun" value={String(year)} options={yearOptions} />
        </div>
        <CashflowChart data={cashflow} />
      </div>

      {/* Pie chart distribusi */}
      <div className="card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Distribusi Pengeluaran
            </h2>
            <p className="text-sm text-slate-500">Per kategori — {monthLabel(month)}</p>
          </div>
          <AutoSubmitSelect param="month" label="Bulan" value={month} options={monthOptions} />
        </div>
        <ExpensePieChart data={distribution} />
      </div>
    </div>
  );
}

import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import {
  formatDateTime,
  formatRupiah,
  monthKeyWIB,
  monthLabel,
  monthRangeWIB,
  toNum,
} from '@/lib/format';
import type { Notification, TransactionWithRefs } from '@/lib/types';

const LEVEL_STYLE: Record<string, { badge: string; border: string }> = {
  info: { badge: 'bg-sky-100 text-sky-700', border: 'border-sky-200' },
  warning: { badge: 'bg-amber-100 text-amber-800', border: 'border-amber-200' },
  danger: { badge: 'bg-red-100 text-red-700', border: 'border-red-200' },
};

function StatCard({
  label,
  value,
  tone = 'slate',
  sub,
}: {
  label: string;
  value: string;
  tone?: 'slate' | 'green' | 'red' | 'indigo';
  sub?: string;
}) {
  const toneClass =
    tone === 'green'
      ? 'text-emerald-600'
      : tone === 'red'
        ? 'text-red-600'
        : tone === 'indigo'
          ? 'text-indigo-600'
          : 'text-slate-900';
  return (
    <div className="card">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 text-xl font-bold tabular-nums ${toneClass}`}>{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

function GoalProgress({
  label,
  saved,
  target,
}: {
  label: string;
  saved: number;
  target: number;
}) {
  const pct = target > 0 ? (saved / target) * 100 : 0;
  return (
    <div className="card">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
        <span className="text-xs font-semibold text-indigo-600">
          {Math.min(100, Math.round(pct))}%
        </span>
      </div>
      <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">
        {formatRupiah(saved)}{' '}
        <span className="text-sm font-normal text-slate-400">/ {formatRupiah(target)}</span>
      </p>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full ${pct >= 100 ? 'bg-emerald-500' : 'bg-indigo-500'}`}
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
    </div>
  );
}

export default async function DashboardPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { start, end } = monthRangeWIB();

  const [balancesRes, monthTxRes, healthRes, recentRes, notifRes] = await Promise.all([
    supabase
      .from('v_source_balances')
      .select('balance, is_active')
      .eq('user_id', user.id),
    supabase
      .from('transactions')
      .select('type, amount')
      .eq('user_id', user.id)
      .gte('transaction_at', start)
      .lt('transaction_at', end),
    supabase.rpc('get_financial_health'),
    supabase
      .from('transactions')
      .select('*, categories(name), sources(name)')
      .eq('user_id', user.id)
      .order('transaction_at', { ascending: false })
      .limit(10),
    supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1),
  ]);

  const balances = (balancesRes.data ?? []) as Array<{ balance: number; is_active: boolean }>;
  const totalBalance = balances
    .filter((b) => b.is_active)
    .reduce((sum, b) => sum + toNum(b.balance), 0);

  const monthTx = (monthTxRes.data ?? []) as Array<{ type: string; amount: number }>;
  const incomeThisMonth = monthTx
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + toNum(t.amount), 0);
  const expenseThisMonth = monthTx
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + toNum(t.amount), 0);

  const health = (healthRes.data ?? [])[0];
  const recent = (recentRes.data ?? []) as TransactionWithRefs[];
  const latestNotif = ((notifRes.data ?? [])[0] ?? null) as Notification | null;

  const monthKey = monthKeyWIB();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 md:text-2xl">Ringkasan</h1>
        <p className="text-sm text-slate-500">Periode {monthLabel(monthKey)}</p>
      </div>

      {/* Kartu notifikasi anggaran terbaru */}
      {latestNotif && (
        <div
          className={`rounded-xl border-l-4 bg-white px-4 py-3 shadow-sm ${
            LEVEL_STYLE[latestNotif.level]?.border ?? 'border-slate-300'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  LEVEL_STYLE[latestNotif.level]?.badge ?? 'bg-slate-100 text-slate-600'
                }`}
              >
                Anggaran
              </span>
              <p className="text-sm text-slate-700">{latestNotif.message}</p>
            </div>
            <Link href="/anggaran" className="text-xs font-medium text-indigo-600 hover:underline">
              Lihat anggaran →
            </Link>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {formatDateTime(latestNotif.created_at)}
            {!latestNotif.is_read && ' • belum dibaca'}
          </p>
        </div>
      )}

      {/* Stat utama */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Total Saldo" value={formatRupiah(totalBalance)} tone="indigo" sub="Semua sumber dana aktif" />
        <StatCard label="Pemasukan Bulan Ini" value={formatRupiah(incomeThisMonth)} tone="green" />
        <StatCard label="Pengeluaran Bulan Ini" value={formatRupiah(expenseThisMonth)} tone="red" />
        <GoalProgress
          label="Dana Darurat"
          saved={toNum(health?.emergency_saved ?? 0)}
          target={toNum(health?.emergency_target ?? health?.emergency_min ?? 0)}
        />
        <GoalProgress
          label="Dana Tabungan"
          saved={toNum(health?.savings_saved ?? 0)}
          target={toNum(health?.savings_target ?? 0)}
        />
        <StatCard
          label="Sisa Bulan Ini"
          value={formatRupiah(incomeThisMonth - expenseThisMonth)}
          tone={incomeThisMonth - expenseThisMonth >= 0 ? 'green' : 'red'}
          sub="Pemasukan − pengeluaran bulan ini"
        />
      </div>

      {/* 10 transaksi terakhir */}
      <div className="card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">10 Transaksi Terakhir</h2>
          <Link href="/pemasukan" className="text-xs font-medium text-indigo-600 hover:underline">
            Kelola →
          </Link>
        </div>

        {recent.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
            Belum ada transaksi. Mulai catat pemasukan atau pengeluaran.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recent.map((t) => {
              const isIncome = t.type === 'income';
              return (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {t.categories?.name ?? 'Tanpa kategori'}
                      <span className="ml-2 text-xs font-normal text-slate-400">
                        {t.sources?.name}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDateTime(t.transaction_at)}
                      {t.note ? ` • ${t.note}` : ''}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-sm font-semibold tabular-nums ${
                      isIncome ? 'text-emerald-600' : 'text-red-600'
                    }`}
                  >
                    {isIncome ? '+' : '−'}
                    {formatRupiah(toNum(t.amount))}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

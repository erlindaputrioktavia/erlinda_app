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
  info: { badge: 'bg-[#E3EFEA] text-[#275245]', border: 'border-[#3D7A68]' },
  warning: { badge: 'bg-[#FCEBEF] text-[#9E475D]', border: 'border-[#E598AB]' },
  danger: { badge: 'bg-[#F6DCE2] text-[#9E475D]', border: 'border-[#B8506A]' },
};

function StatCard({
  label,
  value,
  tone = 'slate',
  sub,
}: {
  label: string;
  value: string;
  tone?: 'slate' | 'sage' | 'deepSage' | 'pink';
  sub?: string;
}) {
  const toneClass =
    tone === 'deepSage'
      ? 'text-[#2F6152]'
      : tone === 'sage'
        ? 'text-[#3D7A68]'
        : tone === 'pink'
          ? 'text-[#B8506A]'
          : 'text-slate-900';
  return (
    <div className="card">
      <p className="text-xs font-medium uppercase tracking-wide text-[#64746E]">{label}</p>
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
        <p className="text-xs font-medium uppercase tracking-wide text-[#64746E]">{label}</p>
        <span className="text-xs font-semibold text-[#B8506A]">
          {Math.min(100, Math.round(pct))}%
        </span>
      </div>
      <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">
        {formatRupiah(saved)}{' '}
        <span className="text-sm font-normal text-slate-400">/ {formatRupiah(target)}</span>
      </p>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#FCEBEF]">
        <div
          className="h-full rounded-full bg-[#E598AB]"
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
          className={`rounded-2xl border border-[#E4EBE7] border-l-4 bg-[#FFFFFF] px-4 py-3 shadow-sm ${
            LEVEL_STYLE[latestNotif.level]?.border ?? 'border-l-[#3D7A68]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  LEVEL_STYLE[latestNotif.level]?.badge ?? 'bg-[#E3EFEA] text-[#275245]'
                }`}
              >
                Anggaran
              </span>
              <p className="text-sm text-slate-700">{latestNotif.message}</p>
            </div>
            <Link
              href="/anggaran"
              className="text-xs font-medium text-[#3D7A68] hover:text-[#2F6152] hover:underline"
            >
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
        <StatCard label="Total Saldo" value={formatRupiah(totalBalance)} tone="deepSage" sub="Semua sumber dana aktif" />
        <StatCard label="Pemasukan Bulan Ini" value={formatRupiah(incomeThisMonth)} tone="sage" />
        <StatCard label="Pengeluaran Bulan Ini" value={formatRupiah(expenseThisMonth)} tone="pink" />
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
          tone={incomeThisMonth - expenseThisMonth >= 0 ? 'deepSage' : 'pink'}
          sub="Pemasukan − pengeluaran bulan ini"
        />
      </div>

      {/* 10 transaksi terakhir */}
      <div className="card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">10 Transaksi Terakhir</h2>
          <Link
            href="/pemasukan"
            className="text-xs font-medium text-[#3D7A68] hover:text-[#2F6152] hover:underline"
          >
            Kelola →
          </Link>
        </div>

        {recent.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#D4DFD9] bg-[#F7F9F8] px-4 py-8 text-center text-sm text-[#64746E]">
            Belum ada transaksi. Mulai catat pemasukan atau pengeluaran.
          </p>
        ) : (
          <ul className="divide-y divide-[#E4EBE7]">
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
                      isIncome ? 'text-[#3D7A68]' : 'text-[#B8506A]'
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

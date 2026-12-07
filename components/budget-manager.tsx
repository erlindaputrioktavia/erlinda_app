'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { MoneyInput } from '@/components/money-input';
import { saveBudget, deleteBudget } from '@/lib/actions/budgets';
import { budgetSchema, type BudgetValues } from '@/lib/validators';
import { formatDateTime, formatRupiah, monthLabel, toNum } from '@/lib/format';
import { ALERT_LEVEL_LABEL } from '@/lib/constants';
import type { Category, Notification } from '@/lib/types';

export interface BudgetRow {
  id: string;
  category_id: string | null;
  month: string;
  amount_limit: number;
  category_name: string | null;
  spent: number;
}

const LEVEL_TONE: Record<string, string> = {
  info: 'bg-[#E3EFEA] text-[#275245]',
  warning: 'bg-[#FCEBEF] text-[#9E475D]',
  danger: 'bg-[#F6DCE2] text-[#9E475D]',
};

function progressColor(pct: number) {
  if (pct >= 100) return 'bg-[#B8506A]';
  if (pct >= 80) return 'bg-[#E598AB]';
  if (pct >= 50) return 'bg-[#529480]';
  return 'bg-[#3D7A68]';
}

function BudgetForm({
  month,
  categories,
  editing,
  onDone,
}: {
  month: string;
  categories: Category[];
  editing: BudgetRow | null;
  onDone: (msg: string) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BudgetValues>({
    resolver: zodResolver(budgetSchema),
    defaultValues: editing
      ? {
          month: editing.month.slice(0, 7),
          category_id: editing.category_id ?? '',
          amount_limit: new Intl.NumberFormat('id-ID').format(
            Number(editing.amount_limit)
          ),
        }
      : { month, category_id: '', amount_limit: '' },
  });

  const onSubmit = async (values: BudgetValues) => {
    setBusy(true);
    setError(null);
    const res = await saveBudget(values);
    setBusy(false);
    if (res.ok) onDone(res.message ?? 'Anggaran disimpan');
    else setError(res.error ?? 'Gagal menyimpan');
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {error && (
        <div className="rounded-xl border border-[#F0C6D0] bg-[#FCEBEF] px-3 py-2 text-sm text-[#9E475D]">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="label">Bulan</label>
          <input type="month" className="input" {...register('month')} />
          {errors.month && (
            <p className="mt-1 text-xs text-[#B8506A]">{errors.month.message}</p>
          )}
        </div>

        <div>
          <label className="label">Kategori</label>
          <select className="input" {...register('category_id')}>
            <option value="">Semua kategori (Total)</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {errors.category_id && (
            <p className="mt-1 text-xs text-[#B8506A]">{errors.category_id.message}</p>
          )}
        </div>

        <div>
          <label className="label">Batas (Rp)</label>
          <MoneyInput className="input" {...register('amount_limit')} />
          {errors.amount_limit && (
            <p className="mt-1 text-xs text-[#B8506A]">{errors.amount_limit.message}</p>
          )}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-[#3D7A68] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#2F6152] disabled:opacity-60"
        >
          {busy ? 'Menyimpan…' : editing ? 'Simpan Perubahan' : 'Simpan Anggaran'}
        </button>
      </div>
    </form>
  );
}

export function BudgetManager({
  month,
  budgets,
  categories,
  notifications,
}: {
  month: string;
  budgets: BudgetRow[];
  categories: Category[];
  notifications: Notification[];
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [editing, setEditing] = useState<BudgetRow | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [banner, setBanner] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const handleDelete = async (id: string) => {
    if (!window.confirm('Hapus anggaran ini? Notifikasi terkait ikut terhapus.')) return;
    const res = await deleteBudget(id);
    if (res.ok) setBanner({ tone: 'ok', text: res.message ?? 'Dihapus' });
    else setBanner({ tone: 'err', text: res.error ?? 'Gagal' });
  };

  const markRead = async (id: string) => {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    router.refresh();
  };

  const markAllRead = async () => {
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('is_read', false)
      .in(
        'budget_id',
        budgets.map((b) => b.id)
      );
    router.refresh();
  };

  const unread = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-6">
      {banner && (
        <div
          className={`rounded-xl border px-3 py-2 text-sm ${
            banner.tone === 'ok'
              ? 'border-[#C9DED6] bg-[#E3EFEA] text-[#275245]'
              : 'border-[#F0C6D0] bg-[#FCEBEF] text-[#9E475D]'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Daftar anggaran */}
      <div className="card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Anggaran {monthLabel(month)}
          </h2>
          <button
            onClick={() => {
              setEditing(null);
              setShowForm((v) => !v);
              setFormKey((k) => k + 1);
            }}
            className="rounded-xl bg-[#3D7A68] px-3.5 py-1.5 text-sm font-semibold text-white transition hover:bg-[#2F6152]"
          >
            {showForm ? 'Tutup' : '+ Anggaran'}
          </button>
        </div>

        {showForm && (
          <div className="mb-5 rounded-xl border border-[#E4EBE7] bg-[#F7F9F8] p-4">
            <BudgetForm
              key={formKey}
              month={month}
              categories={categories}
              editing={editing}
              onDone={(msg) => {
                setShowForm(false);
                setEditing(null);
                setBanner({ tone: 'ok', text: msg });
              }}
            />
          </div>
        )}

        {budgets.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#D4DFD9] bg-[#F7F9F8] px-4 py-8 text-center text-sm text-[#64746E]">
            Belum ada anggaran untuk bulan ini. Buat anggaran total dan/atau per kategori
            agar Smart Spending Alert aktif.
          </p>
        ) : (
          <ul className="space-y-4">
            {budgets.map((b) => {
              const pct = b.amount_limit > 0 ? (b.spent / b.amount_limit) * 100 : 0;
              return (
                <li key={b.id}>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-800">
                      {b.category_name ?? 'Semua kategori (Total)'}
                    </span>
                    <span className="text-xs tabular-nums text-slate-500">
                      {formatRupiah(toNum(b.spent))} / {formatRupiah(toNum(b.amount_limit))}
                      {'  '}
                      <span
                        className={`font-semibold ${
                          pct >= 100
                            ? 'text-[#B8506A]'
                            : pct >= 80
                              ? 'text-[#9E475D]'
                              : 'text-[#3D7A68]'
                        }`}
                      >
                        ({Math.round(pct)}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F3]">
                    <div
                      className={`h-full rounded-full ${progressColor(pct)}`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex gap-2">
                    <button
                      onClick={() => {
                        setEditing(b);
                        setShowForm(true);
                        setFormKey((k) => k + 1);
                      }}
                      className="text-xs font-medium text-[#3D7A68] hover:text-[#2F6152] hover:underline"
                    >
                      Ubah
                    </button>
                    <button
                      onClick={() => handleDelete(b.id)}
                      className="text-xs font-medium text-[#B8506A] hover:text-[#9E475D] hover:underline"
                    >
                      Hapus
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Riwayat notifikasi */}
      <div className="card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">Riwayat Notifikasi</h2>
          {unread > 0 && (
            <button
              onClick={markAllRead}
              className="text-xs font-medium text-[#3D7A68] hover:text-[#2F6152] hover:underline"
            >
              Tandai semua sudah dibaca
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <p className="text-sm text-slate-500">
            Belum ada notifikasi anggaran pada bulan ini.
          </p>
        ) : (
          <ul className="space-y-2">
            {notifications.map((n) => (
              <li
                key={n.id}
                className={`flex flex-wrap items-start justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                  n.is_read
                    ? 'border-[#E4EBE7] bg-[#FFFFFF]'
                    : 'border-[#C9DED6] bg-[#E3EFEA]/50'
                }`}
              >
                <div className="flex min-w-0 items-start gap-2">
                  <span
                    className={`mt-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      LEVEL_TONE[n.level] ?? LEVEL_TONE.info
                    }`}
                  >
                    {ALERT_LEVEL_LABEL[n.level] ?? n.level}
                  </span>
                  <div className="min-w-0">
                    <p className={`text-sm ${n.is_read ? 'text-slate-600' : 'text-slate-800'}`}>
                      {n.message}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {formatDateTime(n.created_at)} • {n.threshold > 100 ? '>100' : n.threshold}%
                    </p>
                  </div>
                </div>
                {!n.is_read && (
                  <button
                    onClick={() => markRead(n.id)}
                    className="shrink-0 text-xs font-medium text-[#3D7A68] hover:text-[#2F6152] hover:underline"
                  >
                    Tandai dibaca
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

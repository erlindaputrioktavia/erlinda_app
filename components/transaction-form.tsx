'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { MoneyInput } from '@/components/money-input';
import { createTransaction, updateTransaction } from '@/lib/actions/transactions';
import { transactionSchema, type TransactionValues } from '@/lib/validators';
import { formatDateTime, fromDatetimeLocalWIB, toDatetimeLocalWIB } from '@/lib/format';
import type { ActionResult, Category, Source, Transaction, TxType } from '@/lib/types';

interface Props {
  type: TxType;
  sources: Source[];
  categories: Category[];
  initial?: Transaction | null;
  onDone: (message: string) => void;
  onCancel?: () => void;
}

export function TransactionForm({ type, sources, categories, initial, onDone, onCancel }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const usableSources = sources.filter((s) => s.is_active || s.id === initial?.source_id);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<TransactionValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues: initial
      ? {
          source_id: initial.source_id,
          category_id: initial.category_id,
          amount: new Intl.NumberFormat('id-ID').format(Number(initial.amount)),
          note: initial.note ?? '',
          transaction_at: toDatetimeLocalWIB(initial.transaction_at),
        }
      : {
          source_id: usableSources[0]?.id ?? '',
          category_id: categories[0]?.id ?? '',
          amount: '',
          note: '',
          transaction_at: toDatetimeLocalWIB(new Date()),
        },
  });

  const watchedAt = watch('transaction_at');
  const preview = watchedAt
    ? (() => {
        const iso = fromDatetimeLocalWIB(watchedAt);
        return iso ? formatDateTime(iso) : '';
      })()
    : '';

  const onSubmit = async (values: TransactionValues) => {
    setBusy(true);
    setError(null);

    let res: ActionResult = initial
      ? await updateTransaction(initial.id, type, values)
      : await createTransaction(type, values);

    // FR-4.3 — konfirmasi bila saldo akan menjadi negatif
    if (!res.ok && res.warning) {
      if (window.confirm(res.warning)) {
        res = initial
          ? await updateTransaction(initial.id, type, values, true)
          : await createTransaction(type, values, true);
      } else {
        setBusy(false);
        return;
      }
    }

    setBusy(false);

    if (res.ok) {
      onDone(res.message ?? 'Tersimpan');
    } else {
      setError(res.error ?? 'Gagal menyimpan');
    }
  };

  const isIncome = type === 'income';

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {error && (
        <div className="rounded-xl border border-[#F0C6D0] bg-[#FCEBEF] px-3 py-2 text-sm text-[#9E475D]">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Sumber Dana</label>
          <select className="input" {...register('source_id')}>
            {usableSources.length === 0 && (
              <option value="">Buat sumber dana dulu</option>
            )}
            {usableSources.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          {errors.source_id && (
            <p className="mt-1 text-xs text-[#B8506A]">{errors.source_id.message}</p>
          )}
        </div>

        <div>
          <label className="label">Kategori</label>
          <select className="input" {...register('category_id')}>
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
          <label className="label">Nominal (Rp)</label>
          <MoneyInput className="input" {...register('amount')} />
          {errors.amount && (
            <p className="mt-1 text-xs text-[#B8506A]">{errors.amount.message}</p>
          )}
        </div>

        <div>
          <label className="label">Tanggal & Jam</label>
          <input type="datetime-local" className="input" {...register('transaction_at')} />
          {preview && (
            <p className="mt-1 text-xs text-slate-500">Tampil: {preview} WIB</p>
          )}
          {errors.transaction_at && (
            <p className="mt-1 text-xs text-[#B8506A]">{errors.transaction_at.message}</p>
          )}
        </div>
      </div>

      <div>
        <label className="label">Catatan (opsional)</label>
        <input
          type="text"
          className="input"
          placeholder={isIncome ? 'mis. uang saku mingguan' : 'mis. makan siang'}
          {...register('note')}
        />
        {errors.note && <p className="mt-1 text-xs text-[#B8506A]">{errors.note.message}</p>}
      </div>

      <div className="flex justify-end gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[#E4EBE7] bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#2F6152] transition hover:bg-[#F1F5F3]"
          >
            Batal
          </button>
        )}
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-[#3D7A68] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#2F6152] disabled:opacity-60"
        >
          {busy ? 'Menyimpan…' : initial ? 'Simpan Perubahan' : isIncome ? 'Tambah Pemasukan' : 'Tambah Pengeluaran'}
        </button>
      </div>
    </form>
  );
}

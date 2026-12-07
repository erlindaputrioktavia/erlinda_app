'use client';

import { useState } from 'react';
import { TransactionForm } from '@/components/transaction-form';
import { Modal } from '@/components/modal';
import { deleteTransaction } from '@/lib/actions/transactions';
import { formatDateTime, formatRupiah, toNum } from '@/lib/format';
import type { Category, Source, TransactionWithRefs, TxType } from '@/lib/types';

interface Props {
  type: TxType;
  transactions: TransactionWithRefs[];
  sources: Source[];
  categories: Category[];
}

export function TransactionManager({ type, transactions, sources, categories }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<TransactionWithRefs | null>(null);
  const [banner, setBanner] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const isIncome = type === 'income';

  const handleDelete = async (id: string) => {
    if (!window.confirm('Hapus transaksi ini?')) return;
    const res = await deleteTransaction(id);
    if (res.ok) {
      setBanner({ tone: 'ok', text: res.message ?? 'Transaksi dihapus' });
    } else {
      setBanner({ tone: 'err', text: res.error ?? 'Gagal menghapus' });
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          {transactions.length} transaksi{isIncome ? ' pemasukan' : ' pengeluaran'}
        </p>
        <button
          onClick={() => {
            setShowForm((v) => !v);
            setBanner(null);
          }}
          className="rounded-xl bg-[#3D7A68] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#2F6152]"
        >
          {showForm ? 'Tutup Form' : isIncome ? '+ Tambah Pemasukan' : '+ Tambah Pengeluaran'}
        </button>
      </div>

      {banner && (
        <div
          className={`mb-4 rounded-xl border px-3 py-2 text-sm ${
            banner.tone === 'ok'
              ? 'border-[#C9DED6] bg-[#E3EFEA] text-[#275245]'
              : 'border-[#F0C6D0] bg-[#FCEBEF] text-[#9E475D]'
          }`}
        >
          {banner.text}
        </div>
      )}

      {showForm && (
        <div className="card mb-5">
          <h3 className="mb-3 text-base font-semibold text-slate-900">
            {isIncome ? 'Catat Pemasukan' : 'Catat Pengeluaran'}
          </h3>
          <TransactionForm
            type={type}
            sources={sources}
            categories={categories}
            onDone={(msg) => {
              setShowForm(false);
              setBanner({ tone: 'ok', text: msg });
            }}
            onCancel={() => setShowForm(false)}
          />
        </div>
      )}

      {transactions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D4DFD9] bg-[#FFFFFF] px-4 py-10 text-center text-sm text-[#64746E]">
          Belum ada {isIncome ? 'pemasukan' : 'pengeluaran'} pada filter ini.
        </div>
      ) : (
        <ul className="space-y-2">
          {transactions.map((t) => (
            <li
              key={t.id}
              className="card flex flex-wrap items-center justify-between gap-3 p-3.5 md:p-4"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-slate-800">
                    {t.categories?.name ?? 'Tanpa kategori'}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      isIncome
                        ? 'bg-[#E3EFEA] text-[#275245]'
                        : 'bg-[#FCEBEF] text-[#9E475D]'
                    }`}
                  >
                    {t.sources?.name ?? '-'}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {formatDateTime(t.transaction_at)}
                  {t.note ? ` • ${t.note}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`text-sm font-semibold tabular-nums ${
                    isIncome ? 'text-[#3D7A68]' : 'text-[#B8506A]'
                  }`}
                >
                  {isIncome ? '+' : '−'}
                  {formatRupiah(toNum(t.amount))}
                </span>
                <div className="flex gap-1">
                  <button
                    onClick={() => {
                      setEditing(t);
                      setBanner(null);
                    }}
                    className="rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#3D7A68] hover:bg-[#E3EFEA]"
                  >
                    Ubah
                  </button>
                  <button
                    onClick={() => handleDelete(t.id)}
                    className="rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#B8506A] hover:bg-[#FCEBEF]"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Ubah Transaksi">
        {editing && (
          <TransactionForm
            type={type}
            sources={sources}
            categories={categories}
            initial={editing}
            onDone={(msg) => {
              setEditing(null);
              setBanner({ tone: 'ok', text: msg });
            }}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>
    </div>
  );
}

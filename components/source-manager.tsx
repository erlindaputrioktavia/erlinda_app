'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Modal } from '@/components/modal';
import {
  createSource,
  updateSource,
  deactivateSource,
  reactivateSource,
  deleteSource,
} from '@/lib/actions/sources';
import { sourceSchema, type SourceValues } from '@/lib/validators';
import { formatRupiah, toNum } from '@/lib/format';
import { SOURCE_TYPES } from '@/lib/constants';
import type { ActionResult, SourceBalance } from '@/lib/types';

const TYPE_TONE: Record<string, string> = {
  dompet: 'bg-amber-100 text-amber-800',
  rekening: 'bg-sky-100 text-sky-800',
  'e-wallet': 'bg-violet-100 text-violet-800',
  lainnya: 'bg-slate-100 text-slate-700',
};

function SourceForm({
  initial,
  onDone,
  onCancel,
}: {
  initial?: SourceBalance | null;
  onDone: (msg: string) => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SourceValues>({
    resolver: zodResolver(sourceSchema),
    defaultValues: initial
      ? {
          name: initial.name,
          type: initial.type,
          initial_balance: new Intl.NumberFormat('id-ID').format(
            Number(initial.initial_balance)
          ),
        }
      : { name: '', type: 'dompet', initial_balance: '0' },
  });

  const onSubmit = async (values: SourceValues) => {
    setBusy(true);
    setError(null);
    const res: ActionResult = initial
      ? await updateSource(initial.id, values)
      : await createSource(values);
    setBusy(false);
    if (res.ok) onDone(res.message ?? 'Tersimpan');
    else setError(res.error ?? 'Gagal menyimpan');
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div>
        <label className="label">Nama</label>
        <input className="input" placeholder="mis. Dompet, BCA, GoPay" {...register('name')} />
        {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Tipe</label>
          <select className="input" {...register('type')}>
            {SOURCE_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          {errors.type && <p className="mt-1 text-xs text-red-600">{errors.type.message}</p>}
        </div>

        <div>
          <label className="label">Saldo Awal (Rp)</label>
          <input className="input" inputMode="numeric" {...register('initial_balance')} />
          {errors.initial_balance && (
            <p className="mt-1 text-xs text-red-600">{errors.initial_balance.message}</p>
          )}
        </div>
      </div>

      <p className="text-xs text-slate-500">
        Saldo akhir dihitung otomatis: saldo awal + pemasukan − pengeluaran − setoran ke
        target tabungan.
      </p>

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {busy ? 'Menyimpan…' : 'Simpan'}
        </button>
      </div>
    </form>
  );
}

export function SourceManager({ sources }: { sources: SourceBalance[] }) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<SourceBalance | null>(null);
  const [banner, setBanner] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const run = async (action: () => Promise<ActionResult>) => {
    const res = await action();
    if (res.ok) setBanner({ tone: 'ok', text: res.message ?? 'Tersimpan' });
    else setBanner({ tone: 'err', text: res.error ?? 'Gagal' });
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">{sources.length} sumber dana</p>
        <button
          onClick={() => {
            setShowForm((v) => !v);
            setBanner(null);
          }}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          {showForm ? 'Tutup Form' : '+ Tambah Sumber Dana'}
        </button>
      </div>

      {banner && (
        <div
          className={`mb-4 rounded-lg border px-3 py-2 text-sm ${
            banner.tone === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {banner.text}
        </div>
      )}

      {showForm && (
        <div className="card mb-5">
          <h3 className="mb-3 text-base font-semibold text-slate-900">Sumber Dana Baru</h3>
          <SourceForm
            onDone={(msg) => {
              setShowForm(false);
              setBanner({ tone: 'ok', text: msg });
            }}
            onCancel={() => setShowForm(false)}
          />
        </div>
      )}

      {sources.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-sm text-slate-500">
          Belum ada sumber dana.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {sources.map((s) => (
            <div
              key={s.id}
              className={`card ${s.is_active ? '' : 'opacity-60'}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-slate-900">{s.name}</h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        TYPE_TONE[s.type] ?? TYPE_TONE.lainnya
                      }`}
                    >
                      {SOURCE_TYPES.find((t) => t.value === s.type)?.label ?? s.type}
                    </span>
                  </div>
                  {!s.is_active && (
                    <span className="mt-1 inline-block text-[11px] font-medium text-slate-400">
                      Nonaktif
                    </span>
                  )}
                </div>
                <span className="text-right text-lg font-bold tabular-nums text-slate-900">
                  {formatRupiah(toNum(s.balance))}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <button
                  onClick={() => {
                    setEditing(s);
                    setBanner(null);
                  }}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                >
                  Ubah
                </button>
                {s.is_active ? (
                  <button
                    onClick={() => run(() => deactivateSource(s.id))}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-amber-600 hover:bg-amber-50"
                  >
                    Nonaktifkan
                  </button>
                ) : (
                  <button
                    onClick={() => run(() => reactivateSource(s.id))}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-emerald-600 hover:bg-emerald-50"
                  >
                    Aktifkan
                  </button>
                )}
                <button
                  onClick={() => {
                    if (window.confirm(`Hapus sumber dana "${s.name}"?`)) {
                      run(() => deleteSource(s.id));
                    }
                  }}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Ubah Sumber Dana">
        {editing && (
          <SourceForm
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

'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Modal } from '@/components/modal';
import { MoneyInput } from '@/components/money-input';
import {
  createGoal,
  updateGoal,
  deleteGoal,
  addContribution,
  deleteContribution,
  syncGoalTargets,
} from '@/lib/actions/savings';
import {
  goalSchema,
  contributionSchema,
  type GoalValues,
  type ContributionValues,
} from '@/lib/validators';
import {
  formatDate,
  formatDateTime,
  formatRupiah,
  toDatetimeLocalWIB,
  toNum,
} from '@/lib/format';
import { GOAL_TYPES } from '@/lib/constants';
import type {
  ActionResult,
  SavingsContribution,
  SavingsGoal,
  Source,
} from '@/lib/types';

export interface GoalRow extends SavingsGoal {
  collected: number;
}

const TYPE_TONE: Record<string, string> = {
  dana_darurat: 'bg-[#FCEBEF] text-[#9E475D]',
  tabungan: 'bg-[#E3EFEA] text-[#275245]',
  lainnya: 'bg-[#F1F5F3] text-[#64746E]',
};

function GoalForm({
  initial,
  onDone,
  onCancel,
}: {
  initial?: SavingsGoal | null;
  onDone: (msg: string) => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<GoalValues>({
    resolver: zodResolver(goalSchema),
    defaultValues: initial
      ? {
          name: initial.name,
          type: initial.type,
          target_amount: new Intl.NumberFormat('id-ID').format(
            Number(initial.target_amount)
          ),
          deadline: initial.deadline ?? '',
        }
      : { name: '', type: 'lainnya', target_amount: '', deadline: '' },
  });

  const onSubmit = async (values: GoalValues) => {
    setBusy(true);
    setError(null);
    const res: ActionResult = initial
      ? await updateGoal(initial.id, values)
      : await createGoal(values);
    setBusy(false);
    if (res.ok) onDone(res.message ?? 'Tersimpan');
    else setError(res.error ?? 'Gagal menyimpan');
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {error && (
        <div className="rounded-xl border border-[#F0C6D0] bg-[#FCEBEF] px-3 py-2 text-sm text-[#9E475D]">
          {error}
        </div>
      )}

      <div>
        <label className="label">Nama Target</label>
        <input className="input" placeholder="mis. Dana Darurat" {...register('name')} />
        {errors.name && <p className="mt-1 text-xs text-[#B8506A]">{errors.name.message}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Tipe</label>
          <select className="input" {...register('type')}>
            {GOAL_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          {errors.type && <p className="mt-1 text-xs text-[#B8506A]">{errors.type.message}</p>}
        </div>

        <div>
          <label className="label">Nominal Target (Rp)</label>
          <MoneyInput className="input" {...register('target_amount')} />
          {errors.target_amount && (
            <p className="mt-1 text-xs text-[#B8506A]">{errors.target_amount.message}</p>
          )}
        </div>
      </div>

      <div>
        <label className="label">Tenggat (opsional)</label>
        <input type="date" className="input" {...register('deadline')} />
        {errors.deadline && (
          <p className="mt-1 text-xs text-[#B8506A]">{errors.deadline.message}</p>
        )}
      </div>

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-[#E4EBE7] bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#2F6152] transition hover:bg-[#F1F5F3]"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-[#3D7A68] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#2F6152] disabled:opacity-60"
        >
          {busy ? 'Menyimpan…' : 'Simpan'}
        </button>
      </div>
    </form>
  );
}

function ContributionForm({
  goal,
  sources,
  onDone,
  onCancel,
}: {
  goal: GoalRow;
  sources: Source[];
  onDone: (msg: string, tone: 'ok' | 'err') => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const usableSources = sources.filter((s) => s.is_active);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ContributionValues>({
    resolver: zodResolver(contributionSchema),
    defaultValues: {
      goal_id: goal.id,
      source_id: usableSources[0]?.id ?? '',
      direction: 'setor',
      amount: '',
      note: '',
      contributed_at: toDatetimeLocalWIB(new Date()),
    },
  });

  const direction = watch('direction');

  const onSubmit = async (values: ContributionValues) => {
    setBusy(true);
    setError(null);

    let res: ActionResult = await addContribution(values);

    if (!res.ok && res.warning) {
      if (window.confirm(res.warning)) {
        res = await addContribution(values, true);
      } else {
        setBusy(false);
        return;
      }
    }

    setBusy(false);
    if (res.ok) onDone(res.message ?? 'Tersimpan', 'ok');
    else {
      setError(res.error ?? 'Gagal menyimpan');
      onDone(res.error ?? 'Gagal menyimpan', 'err');
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {error && (
        <div className="rounded-xl border border-[#F0C6D0] bg-[#FCEBEF] px-3 py-2 text-sm text-[#9E475D]">
          {error}
        </div>
      )}

      <div className="rounded-xl bg-[#F7F9F8] px-3 py-2 text-sm text-slate-600">
        Target: <span className="font-semibold text-slate-800">{goal.name}</span> •
        terkumpul {formatRupiah(toNum(goal.collected))}
      </div>

      <div>
        <span className="label">Jenis</span>
        <div className="grid grid-cols-2 gap-2">
          <label
            className={`cursor-pointer rounded-xl border px-3 py-2 text-center text-sm font-medium transition ${
              direction === 'setor'
                ? 'border-[#3D7A68] bg-[#E3EFEA] text-[#275245]'
                : 'border-[#E4EBE7] bg-[#FFFFFF] text-[#64746E]'
            }`}
          >
            <input type="radio" value="setor" className="sr-only" {...register('direction')} />
            Setor (keluar)
          </label>
          <label
            className={`cursor-pointer rounded-xl border px-3 py-2 text-center text-sm font-medium transition ${
              direction === 'ambil'
                ? 'border-[#E598AB] bg-[#FCEBEF] text-[#9E475D]'
                : 'border-[#E4EBE7] bg-[#FFFFFF] text-[#64746E]'
            }`}
          >
            <input type="radio" value="ambil" className="sr-only" {...register('direction')} />
            Ambil (masuk)
          </label>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Nominal (Rp)</label>
          <MoneyInput className="input" {...register('amount')} />
          {errors.amount && (
            <p className="mt-1 text-xs text-[#B8506A]">{errors.amount.message}</p>
          )}
        </div>
        <div>
          <label className="label">Sumber Dana</label>
          <select className="input" {...register('source_id')}>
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
      </div>

      <div>
        <label className="label">Tanggal & Jam</label>
        <input type="datetime-local" className="input" {...register('contributed_at')} />
        {errors.contributed_at && (
          <p className="mt-1 text-xs text-[#B8506A]">{errors.contributed_at.message}</p>
        )}
      </div>

      <div>
        <label className="label">Catatan (opsional)</label>
        <input className="input" placeholder="mis. setoran mingguan" {...register('note')} />
      </div>

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-[#E4EBE7] bg-[#FFFFFF] px-4 py-2 text-sm font-semibold text-[#2F6152] transition hover:bg-[#F1F5F3]"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-[#3D7A68] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#2F6152] disabled:opacity-60"
        >
          {busy ? 'Menyimpan…' : 'Simpan'}
        </button>
      </div>
    </form>
  );
}

export function SavingsManager({
  goals,
  sources,
  contributions,
}: {
  goals: GoalRow[];
  sources: Source[];
  contributions: SavingsContribution[];
}) {
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [contribFor, setContribFor] = useState<GoalRow | null>(null);
  const [banner, setBanner] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const handleSync = async () => {
    const res = await syncGoalTargets();
    setBanner(
      res.ok
        ? { tone: 'ok', text: res.message ?? 'Target disesuaikan' }
        : { tone: 'err', text: res.error ?? 'Gagal' }
    );
  };

  const handleDeleteGoal = async (goal: GoalRow) => {
    if (
      !window.confirm(
        `Hapus target "${goal.name}"? Seluruh riwayat setoran pada target ini ikut terhapus.`
      )
    )
      return;
    const res = await deleteGoal(goal.id);
    setBanner(
      res.ok
        ? { tone: 'ok', text: res.message ?? 'Dihapus' }
        : { tone: 'err', text: res.error ?? 'Gagal' }
    );
  };

  const handleDeleteContrib = async (id: string) => {
    if (!window.confirm('Hapus riwayat setoran ini?')) return;
    const res = await deleteContribution(id);
    setBanner(
      res.ok
        ? { tone: 'ok', text: res.message ?? 'Dihapus' }
        : { tone: 'err', text: res.error ?? 'Gagal' }
    );
  };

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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">{goals.length} target tabungan</p>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleSync}
            className="rounded-xl border border-[#E4EBE7] bg-[#FFFFFF] px-3.5 py-2 text-sm font-semibold text-[#2F6152] transition hover:bg-[#F1F5F3]"
            title="Hitung ulang nominal target dari rata-rata pemasukan 3 bulan terakhir"
          >
            ↻ Sinkronkan dari pemasukan
          </button>
          <button
            onClick={() => {
              setEditingGoal(null);
              setShowGoalForm(true);
            }}
            className="rounded-xl bg-[#3D7A68] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-[#2F6152]"
          >
            + Target Baru
          </button>
        </div>
      </div>

      {goals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D4DFD9] bg-[#FFFFFF] px-4 py-10 text-center text-sm text-[#64746E]">
          Belum ada target tabungan.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {goals.map((g) => {
            const pct =
              g.target_amount > 0 ? (toNum(g.collected) / toNum(g.target_amount)) * 100 : 0;
            return (
              <div key={g.id} className="card">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-slate-900">{g.name}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          TYPE_TONE[g.type] ?? TYPE_TONE.lainnya
                        }`}
                      >
                        {GOAL_TYPES.find((t) => t.value === g.type)?.label ?? g.type}
                      </span>
                    </div>
                    {g.deadline && (
                      <p className="mt-0.5 text-xs text-slate-400">
                        Tenggat {formatDate(g.deadline)}
                      </p>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-[#B8506A]">
                    {Math.min(100, Math.round(pct))}%
                  </span>
                </div>

                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#FCEBEF]">
                  <div
                    className={`h-full rounded-full ${
                      pct >= 100 ? 'bg-[#3D7A68]' : 'bg-[#E598AB]'
                    }`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>

                <p className="mt-2 text-sm tabular-nums text-slate-600">
                  <span className="font-semibold text-slate-800">
                    {formatRupiah(toNum(g.collected))}
                  </span>{' '}
                  / {formatRupiah(toNum(g.target_amount))}
                </p>

                <div className="mt-3 flex flex-wrap gap-2 border-t border-[#E4EBE7] pt-3">
                  <button
                    onClick={() => setContribFor(g)}
                    className="rounded-xl bg-[#3D7A68] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#2F6152]"
                  >
                    Setor / Ambil
                  </button>
                  <button
                    onClick={() => {
                      setEditingGoal(g);
                      setShowGoalForm(true);
                    }}
                    className="rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#3D7A68] hover:bg-[#E3EFEA]"
                  >
                    Ubah
                  </button>
                  <button
                    onClick={() => handleDeleteGoal(g)}
                    className="rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#B8506A] hover:bg-[#FCEBEF]"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Riwayat setoran */}
      <div className="card">
        <h2 className="mb-3 text-base font-semibold text-slate-900">Riwayat Setoran</h2>
        {contributions.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada setoran.</p>
        ) : (
          <ul className="divide-y divide-[#E4EBE7]">
            {contributions.map((c) => {
              const amount = toNum(c.amount);
              return (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800">
                      {c.savings_goals?.name ?? 'Target'}
                      {c.note ? ` • ${c.note}` : ''}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDateTime(c.contributed_at)} • {c.sources?.name ?? '-'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-sm font-semibold tabular-nums ${
                        amount >= 0 ? 'text-[#3D7A68]' : 'text-[#B8506A]'
                      }`}
                    >
                      {amount >= 0 ? '+' : '−'}
                      {formatRupiah(Math.abs(amount))}
                    </span>
                    <button
                      onClick={() => handleDeleteContrib(c.id)}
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

      <Modal
        open={showGoalForm}
        onClose={() => setShowGoalForm(false)}
        title={editingGoal ? 'Ubah Target' : 'Target Baru'}
      >
        <GoalForm
          initial={editingGoal}
          onDone={(msg) => {
            setShowGoalForm(false);
            setEditingGoal(null);
            setBanner({ tone: 'ok', text: msg });
          }}
          onCancel={() => setShowGoalForm(false)}
        />
      </Modal>

      <Modal
        open={!!contribFor}
        onClose={() => setContribFor(null)}
        title="Setoran / Penarikan"
      >
        {contribFor && (
          <ContributionForm
            goal={contribFor}
            sources={sources}
            onDone={(msg, tone) => {
              setContribFor(null);
              setBanner({ tone, text: msg });
            }}
            onCancel={() => setContribFor(null)}
          />
        )}
      </Modal>
    </div>
  );
}

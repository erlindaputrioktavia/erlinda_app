'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { transactionSchema, type TransactionValues } from '@/lib/validators';
import { parseRupiah, fromDatetimeLocalWIB, formatRupiah, toNum } from '@/lib/format';
import { syncGoalTargets } from '@/lib/actions/savings';
import type { ActionResult, TxType } from '@/lib/types';

type Supabase = ReturnType<typeof createClient>;

/** Saldo sebuah sumber dana lewat view v_source_balances (FR-2.3). */
async function getSourceBalance(supabase: Supabase, sourceId: string): Promise<number | null> {
  const { data } = await supabase
    .from('v_source_balances')
    .select('balance')
    .eq('id', sourceId)
    .maybeSingle();
  return data ? toNum(data.balance) : null;
}

/** FR-4.3: pengeluaran tidak boleh membuat saldo negatif. */
async function checkNegativeBalance(
  supabase: Supabase,
  args: {
    sourceId: string;
    amount: number;
    oldAmount?: number;
    oldSourceId?: string;
  }
): Promise<string | null> {
  const bal = await getSourceBalance(supabase, args.sourceId);
  if (bal === null) return null;

  let after: number;
  if (args.oldAmount !== undefined && args.oldSourceId === args.sourceId) {
    after = bal - args.oldAmount + args.amount; // sumber sama: saldo sudah termasuk transaksi lama
  } else {
    after = bal - args.amount; // sumber baru / transaksi baru
  }

  if (after < 0) {
    return `Saldo sumber dana ini akan menjadi negatif (${formatRupiah(after)}). Tetap simpan pengeluaran?`;
  }
  return null;
}

export async function createTransaction(
  type: TxType,
  values: TransactionValues,
  force = false
): Promise<ActionResult> {
  const parsed = transactionSchema.safeParse({ ...values, force });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Data tidak valid' };
  }
  const v = parsed.data;

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Sesi berakhir, silakan login ulang' };

  const amount = parseRupiah(v.amount);
  const iso = fromDatetimeLocalWIB(v.transaction_at);
  if (!iso) return { ok: false, error: 'Tanggal & jam tidak valid' };

  if (type === 'expense' && !force) {
    const warning = await checkNegativeBalance(supabase, { sourceId: v.source_id, amount });
    if (warning) return { ok: false, warning };
  }

  const { error } = await supabase.from('transactions').insert({
    user_id: user.id,
    source_id: v.source_id,
    category_id: v.category_id,
    type,
    amount,
    note: v.note?.trim() || null,
    transaction_at: iso,
  });

  if (error) return { ok: false, error: error.message };

  // FR-7.3: pemasukan baru menyesuaikan nominal target tabungan otomatis
  if (type === 'income') {
    try {
      await syncGoalTargets();
    } catch {
      // target menyusul; bukan penghalang simpan transaksi
    }
  }

  revalidatePath('/', 'layout');
  return { ok: true, message: type === 'income' ? 'Pemasukan dicatat' : 'Pengeluaran dicatat' };
}

export async function updateTransaction(
  id: string,
  type: TxType,
  values: TransactionValues,
  force = false
): Promise<ActionResult> {
  const parsed = transactionSchema.safeParse({ ...values, force });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Data tidak valid' };
  }
  const v = parsed.data;

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Sesi berakhir, silakan login ulang' };

  const { data: old } = await supabase
    .from('transactions')
    .select('amount, source_id, type')
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();
  if (!old) return { ok: false, error: 'Transaksi tidak ditemukan' };

  const amount = parseRupiah(v.amount);
  const iso = fromDatetimeLocalWIB(v.transaction_at);
  if (!iso) return { ok: false, error: 'Tanggal & jam tidak valid' };

  if (type === 'expense' && !force) {
    const warning = await checkNegativeBalance(supabase, {
      sourceId: v.source_id,
      amount,
      oldAmount: toNum(old.amount),
      oldSourceId: old.source_id,
    });
    if (warning) return { ok: false, warning };
  }

  const { error } = await supabase
    .from('transactions')
    .update({
      source_id: v.source_id,
      category_id: v.category_id,
      amount,
      note: v.note?.trim() || null,
      transaction_at: iso,
    })
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) return { ok: false, error: error.message };

  if (type === 'income') {
    try {
      await syncGoalTargets();
    } catch {
      // abaikan
    }
  }

  revalidatePath('/', 'layout');
  return { ok: true, message: 'Transaksi diperbarui' };
}

export async function deleteTransaction(id: string): Promise<ActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Sesi berakhir, silakan login ulang' };

  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) return { ok: false, error: error.message };

  revalidatePath('/', 'layout');
  return { ok: true, message: 'Transaksi dihapus' };
}

'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { budgetSchema, type BudgetValues } from '@/lib/validators';
import { parseRupiah, monthStartISO } from '@/lib/format';
import type { ActionResult } from '@/lib/types';

export type SaveBudgetResult =
  | { ok: true; id: string; message?: string }
  | { ok: false; error: string };

/**
 * FR-6.1 & FR-6.5: simpan anggaran lalu panggil
 * rpc('check_budget_alerts_for_budget') untuk pengecekan ulang notifikasi.
 */
export async function saveBudget(values: BudgetValues): Promise<SaveBudgetResult> {
  const parsed = budgetSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Data tidak valid' };
  }
  const v = parsed.data;

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Sesi berakhir, silakan login ulang' };

  const monthStart = monthStartISO(v.month);
  const categoryId = v.category_id ? v.category_id : null;
  const amountLimit = parseRupiah(v.amount_limit);
  if (amountLimit <= 0) return { ok: false, error: 'Batas anggaran harus lebih dari 0' };

  let q = supabase.from('budgets').select('id').eq('user_id', user.id).eq('month', monthStart);
  q = categoryId ? q.eq('category_id', categoryId) : q.is('category_id', null);
  const { data: existing } = await q.maybeSingle();

  let budgetId = existing?.id as string | undefined;

  if (existing) {
    const { error } = await supabase
      .from('budgets')
      .update({ amount_limit: amountLimit })
      .eq('id', existing.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { data, error } = await supabase
      .from('budgets')
      .insert({
        user_id: user.id,
        category_id: categoryId,
        month: monthStart,
        amount_limit: amountLimit,
      })
      .select('id')
      .single();
    if (error) return { ok: false, error: error.message };
    budgetId = data.id;
  }

  if (!budgetId) {
    return { ok: false, error: 'Gagal menyimpan anggaran' };
  }

  // FR-6.5 — pengecekan ulang alert setelah anggaran dibuat/diubah
  await supabase.rpc('check_budget_alerts_for_budget', { p_budget: budgetId });

  revalidatePath('/', 'layout');
  return { ok: true, id: budgetId, message: 'Anggaran disimpan' };
}

export async function deleteBudget(id: string): Promise<ActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Sesi berakhir, silakan login ulang' };

  const { error } = await supabase.from('budgets').delete().eq('id', id).eq('user_id', user.id);
  if (error) return { ok: false, error: error.message };

  revalidatePath('/', 'layout');
  return { ok: true, message: 'Anggaran dihapus' };
}

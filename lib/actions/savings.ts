'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { goalSchema, contributionSchema, type GoalValues, type ContributionValues } from '@/lib/validators';
import { parseRupiah, fromDatetimeLocalWIB, toNum, WIB_OFFSET_MS } from '@/lib/format';
import type { ActionResult } from '@/lib/types';

export async function createGoal(values: GoalValues): Promise<ActionResult> {
  const parsed = goalSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Data tidak valid' };
  }
  const v = parsed.data;

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Sesi berakhir, silakan login ulang' };

  const { error } = await supabase.from('savings_goals').insert({
    user_id: user.id,
    name: v.name.trim(),
    type: v.type,
    target_amount: parseRupiah(v.target_amount),
    deadline: v.deadline || null,
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath('/', 'layout');
  return { ok: true, message: 'Target tabungan dibuat' };
}

export async function updateGoal(id: string, values: GoalValues): Promise<ActionResult> {
  const parsed = goalSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Data tidak valid' };
  }
  const v = parsed.data;

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Sesi berakhir, silakan login ulang' };

  const { error } = await supabase
    .from('savings_goals')
    .update({
      name: v.name.trim(),
      type: v.type,
      target_amount: parseRupiah(v.target_amount),
      deadline: v.deadline || null,
    })
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) return { ok: false, error: error.message };

  revalidatePath('/', 'layout');
  return { ok: true, message: 'Target tabungan diperbarui' };
}

export async function deleteGoal(id: string): Promise<ActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Sesi berakhir, silakan login ulang' };

  const { error } = await supabase
    .from('savings_goals')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) return { ok: false, error: error.message };

  revalidatePath('/', 'layout');
  return { ok: true, message: 'Target tabungan dihapus' };
}

/**
 * FR-7.2: setoran (positif) / penarikan (negatif) dicatat di
 * savings_contributions dan mengurangi/menambah saldo sumber dana.
 */
export async function addContribution(
  values: ContributionValues,
  force = false
): Promise<ActionResult> {
  const parsed = contributionSchema.safeParse({ ...values, force });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Data tidak valid' };
  }
  const v = parsed.data;

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Sesi berakhir, silakan login ulang' };

  const nominal = parseRupiah(v.amount);
  if (nominal <= 0) return { ok: false, error: 'Nominal harus lebih dari 0' };

  const signed = v.direction === 'setor' ? nominal : -nominal;
  const iso = fromDatetimeLocalWIB(v.contributed_at);
  if (!iso) return { ok: false, error: 'Tanggal & jam tidak valid' };

  if (v.direction === 'setor' && !force) {
    // Setoran mengurangi saldo sumber dana — tidak boleh membuatnya negatif
    const { data: balRow } = await supabase
      .from('v_source_balances')
      .select('balance')
      .eq('id', v.source_id)
      .maybeSingle();
    const bal = balRow ? toNum(balRow.balance) : 0;
    if (bal - nominal < 0) {
      return {
        ok: false,
        warning: `Saldo sumber dana ini akan menjadi negatif (Rp ${
          new Intl.NumberFormat('id-ID').format(bal - nominal)
        },-). Tetap setor?`,
      };
    }
  }

  if (v.direction === 'ambil') {
    const { data: rows } = await supabase
      .from('savings_contributions')
      .select('amount')
      .eq('goal_id', v.goal_id)
      .eq('user_id', user.id);
    const collected = (rows ?? []).reduce((sum, r) => sum + toNum(r.amount), 0);
    if (nominal > collected) {
      return {
        ok: false,
        error: `Penarikan melebihi saldo target (terkumpul Rp ${new Intl.NumberFormat(
          'id-ID'
        ).format(collected)},-)`,
      };
    }
  }

  const { error } = await supabase.from('savings_contributions').insert({
    user_id: user.id,
    goal_id: v.goal_id,
    source_id: v.source_id,
    amount: signed,
    note: v.note?.trim() || null,
    contributed_at: iso,
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath('/', 'layout');
  return { ok: true, message: v.direction === 'setor' ? 'Setoran dicatat' : 'Penarikan dicatat' };
}

export async function deleteContribution(id: string): Promise<ActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Sesi berakhir, silakan login ulang' };

  const { error } = await supabase
    .from('savings_contributions')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) return { ok: false, error: error.message };

  revalidatePath('/', 'layout');
  return { ok: true, message: 'Riwayat setoran dihapus' };
}

/**
 * FR-7.3 + FR-8.1–8.3: nominal target dana darurat = pengali profil ×
 * rata-rata pemasukan 3 bulan penuh terakhir (fallback: pemasukan bulan
 * berjalan). Tabungan = 24 × pemasukan bulanan.
 */
export async function syncGoalTargets(): Promise<ActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Sesi berakhir, silakan login ulang' };

  const { data: profile } = await supabase
    .from('profiles')
    .select('emergency_months')
    .eq('id', user.id)
    .maybeSingle();
  const multiplier = profile?.emergency_months ?? 6;

  // Batas bulan dalam zona Asia/Jakarta
  const shifted = new Date(Date.now() + WIB_OFFSET_MS);
  const curStart = new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), 1) - WIB_OFFSET_MS
  );
  const start3 = new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() - 3, 1) - WIB_OFFSET_MS
  );

  // Rata-rata 3 bulan penuh terakhir (FR-8.1)
  const { data: past } = await supabase
    .from('transactions')
    .select('amount, transaction_at')
    .eq('user_id', user.id)
    .eq('type', 'income')
    .gte('transaction_at', start3.toISOString())
    .lt('transaction_at', curStart.toISOString());

  const perMonth = new Map<string, number>();
  for (const row of past ?? []) {
    const shiftedRow = new Date(new Date(row.transaction_at).getTime() + WIB_OFFSET_MS);
    const key = `${shiftedRow.getUTCFullYear()}-${shiftedRow.getUTCMonth()}`;
    perMonth.set(key, (perMonth.get(key) ?? 0) + toNum(row.amount));
  }

  let income = 0;
  if (perMonth.size > 0) {
    let total = 0;
    perMonth.forEach((v) => {
      total += v;
    });
    income = Math.round(total / perMonth.size);
  } else {
    // Fallback: pemasukan bulan berjalan
    const { data: current } = await supabase
      .from('transactions')
      .select('amount')
      .eq('user_id', user.id)
      .eq('type', 'income')
      .gte('transaction_at', curStart.toISOString());
    income = (current ?? []).reduce((sum, r) => sum + toNum(r.amount), 0);
  }

  if (income <= 0) {
    return { ok: true, message: 'Belum ada pemasukan — target belum disesuaikan' };
  }

  const { data: goals } = await supabase
    .from('savings_goals')
    .select('id, type')
    .eq('user_id', user.id)
    .in('type', ['dana_darurat', 'tabungan']);

  for (const goal of goals ?? []) {
    const target =
      goal.type === 'dana_darurat' ? income * multiplier : income * 24;
    await supabase
      .from('savings_goals')
      .update({ target_amount: target })
      .eq('id', goal.id)
      .eq('user_id', user.id);
  }

  revalidatePath('/', 'layout');
  return { ok: true, message: 'Target disesuaikan dari pemasukan bulanan' };
}

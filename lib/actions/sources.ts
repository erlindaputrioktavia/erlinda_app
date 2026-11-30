'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { sourceSchema, type SourceValues } from '@/lib/validators';
import { parseRupiah } from '@/lib/format';
import type { ActionResult } from '@/lib/types';

export async function createSource(values: SourceValues): Promise<ActionResult> {
  const parsed = sourceSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Data tidak valid' };
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Sesi berakhir, silakan login ulang' };

  const { error } = await supabase.from('sources').insert({
    user_id: user.id,
    name: parsed.data.name.trim(),
    type: parsed.data.type,
    initial_balance: parseRupiah(parsed.data.initial_balance),
  });

  if (error) {
    if (error.code === '23505') return { ok: false, error: 'Nama sumber dana sudah dipakai' };
    return { ok: false, error: error.message };
  }

  revalidatePath('/', 'layout');
  return { ok: true, message: 'Sumber dana ditambahkan' };
}

export async function updateSource(
  id: string,
  values: SourceValues
): Promise<ActionResult> {
  const parsed = sourceSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Data tidak valid' };
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Sesi berakhir, silakan login ulang' };

  const { error } = await supabase
    .from('sources')
    .update({
      name: parsed.data.name.trim(),
      type: parsed.data.type,
      initial_balance: parseRupiah(parsed.data.initial_balance),
    })
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    if (error.code === '23505') return { ok: false, error: 'Nama sumber dana sudah dipakai' };
    return { ok: false, error: error.message };
  }

  revalidatePath('/', 'layout');
  return { ok: true, message: 'Sumber dana diperbarui' };
}

export async function deactivateSource(id: string): Promise<ActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Sesi berakhir, silakan login ulang' };

  const { error } = await supabase
    .from('sources')
    .update({ is_active: false })
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) return { ok: false, error: error.message };

  revalidatePath('/', 'layout');
  return { ok: true, message: 'Sumber dana dinonaktifkan' };
}

export async function reactivateSource(id: string): Promise<ActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Sesi berakhir, silakan login ulang' };

  const { error } = await supabase
    .from('sources')
    .update({ is_active: true })
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) return { ok: false, error: error.message };

  revalidatePath('/', 'layout');
  return { ok: true, message: 'Sumber dana diaktifkan kembali' };
}

/** FR-2.2: sumber yang punya transaksi/setoran tidak bisa dihapus permanen. */
export async function deleteSource(id: string): Promise<ActionResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Sesi berakhir, silakan login ulang' };

  const [{ count: txCount }, { count: contribCount }] = await Promise.all([
    supabase.from('transactions').select('*', { count: 'exact', head: true }).eq('source_id', id),
    supabase
      .from('savings_contributions')
      .select('*', { count: 'exact', head: true })
      .eq('source_id', id),
  ]);

  if ((txCount ?? 0) > 0 || (contribCount ?? 0) > 0) {
    return {
      ok: false,
      error:
        'Sumber dana memiliki transaksi riwayat dan tidak bisa dihapus. Nonaktifkan saja agar tetap tersimpan.',
    };
  }

  const { error } = await supabase.from('sources').delete().eq('id', id).eq('user_id', user.id);
  if (error) return { ok: false, error: error.message };

  revalidatePath('/', 'layout');
  return { ok: true, message: 'Sumber dana dihapus' };
}

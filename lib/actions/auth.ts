'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { loginSchema, registerSchema, type LoginValues, type RegisterValues } from '@/lib/validators';

export async function signIn(values: LoginValues): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = loginSchema.safeParse(values);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.errors[0]?.message ?? 'Data tidak valid' };
    }

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword(parsed.data);

    if (error) {
      return {
        ok: false,
        error:
          error.message.includes('Invalid login credentials')
            ? 'Email atau password salah'
            : error.message,
      };
    }

    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message ?? 'Terjadi kesalahan saat masuk' };
  }
}

export async function signUp(values: RegisterValues): Promise<{
  ok: boolean;
  error?: string;
  needsConfirmation?: boolean;
}> {
  try {
    const parsed = registerSchema.safeParse(values);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.errors[0]?.message ?? 'Data tidak valid' };
    }

    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: { data: { full_name: parsed.data.full_name } },
    });

    if (error) return { ok: false, error: error.message };

    return { ok: true, needsConfirmation: !data.session };
  } catch (err: any) {
    return { ok: false, error: err?.message ?? 'Terjadi kesalahan saat mendaftar' };
  }
}

export async function signOut(): Promise<void> {
  const supabase = createClient();
  await supabase.auth.signOut();
  redirect('/login');
}

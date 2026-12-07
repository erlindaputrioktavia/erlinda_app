'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { signUp } from '@/lib/actions/auth';
import { registerSchema, type RegisterValues } from '@/lib/validators';

export default function RegisterPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (values: RegisterValues) => {
    setLoading(true);
    setServerError(null);
    try {
      const res = await signUp(values);
      setLoading(false);

      if (!res || !res.ok) {
        setServerError(res?.error ?? 'Pendaftaran gagal');
        return;
      }

      if (res.needsConfirmation) {
        setNotice(
          'Pendaftaran berhasil! Cek email Anda untuk konfirmasi, lalu masuk.'
        );
        return;
      }

      router.push('/');
      router.refresh();
    } catch (err: any) {
      setLoading(false);
      setServerError(err?.message ?? 'Terjadi kesalahan saat mendaftar. Coba lagi.');
    }
  };

  return (
    <div className="card">
      <h2 className="mb-4 text-lg font-semibold text-slate-900">Daftar</h2>

      {serverError && (
        <div className="mb-4 rounded-xl border border-[#F0C6D0] bg-[#FCEBEF] px-3 py-2 text-sm text-[#9E475D]">
          {serverError}
        </div>
      )}
      {notice && (
        <div className="mb-4 rounded-xl border border-[#C9DED6] bg-[#E3EFEA] px-3 py-2 text-sm text-[#275245]">
          {notice}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="label" htmlFor="full_name">
            Nama Lengkap
          </label>
          <input
            id="full_name"
            type="text"
            autoComplete="name"
            className="input"
            placeholder="Nama Anda"
            {...register('full_name')}
          />
          {errors.full_name && (
            <p className="mt-1 text-xs text-[#B8506A]">{errors.full_name.message}</p>
          )}
        </div>

        <div>
          <label className="label" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            className="input"
            placeholder="email@contoh.com"
            {...register('email')}
          />
          {errors.email && (
            <p className="mt-1 text-xs text-[#B8506A]">{errors.email.message}</p>
          )}
        </div>

        <div>
          <label className="label" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            className="input"
            placeholder="Minimal 6 karakter"
            {...register('password')}
          />
          {errors.password && (
            <p className="mt-1 text-xs text-[#B8506A]">{errors.password.message}</p>
          )}
        </div>

        <div>
          <label className="label" htmlFor="confirm">
            Ulangi Password
          </label>
          <input
            id="confirm"
            type="password"
            autoComplete="new-password"
            className="input"
            placeholder="Ketik ulang password"
            {...register('confirm')}
          />
          {errors.confirm && (
            <p className="mt-1 text-xs text-[#B8506A]">{errors.confirm.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-[#3D7A68] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2F6152] disabled:opacity-60"
        >
          {loading ? 'Memproses…' : 'Daftar'}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-[#64746E]">
        Sudah punya akun?{' '}
        <Link href="/login" className="font-medium text-[#3D7A68] hover:text-[#2F6152] hover:underline">
          Masuk
        </Link>
      </p>
    </div>
  );
}

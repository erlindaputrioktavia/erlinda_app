'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { signIn } from '@/lib/actions/auth';
import { loginSchema, type LoginValues } from '@/lib/validators';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const errorParam = searchParams.get('error');
    if (errorParam) {
      setServerError(errorParam);
    }
    const code = searchParams.get('code');
    if (code) {
      const next = searchParams.get('next') ?? '/';
      window.location.href = `/auth/callback?code=${encodeURIComponent(code)}&next=${encodeURIComponent(next)}`;
    }
  }, [searchParams]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginValues) => {
    setLoading(true);
    setServerError(null);
    try {
      const res = await signIn(values);
      setLoading(false);
      if (!res || !res.ok) {
        setServerError(res?.error ?? 'Email atau password salah');
        return;
      }
      const next = searchParams.get('next');
      router.push(next && next.startsWith('/') ? next : '/');
      router.refresh();
    } catch (err: any) {
      setLoading(false);
      setServerError(err?.message ?? 'Terjadi kesalahan saat masuk. Coba lagi.');
    }
  };

  return (
    <div className="card">
      <h2 className="mb-4 text-lg font-semibold text-slate-900">Masuk</h2>

      {serverError && (
        <div className="mb-4 rounded-xl border border-[#F0C6D0] bg-[#FCEBEF] px-3 py-2 text-sm text-[#9E475D]">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
            autoComplete="current-password"
            className="input"
            placeholder="Minimal 6 karakter"
            {...register('password')}
          />
          {errors.password && (
            <p className="mt-1 text-xs text-[#B8506A]">{errors.password.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-[#3D7A68] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2F6152] disabled:opacity-60"
        >
          {loading ? 'Memproses…' : 'Masuk'}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-[#64746E]">
        Belum punya akun?{' '}
        <Link href="/register" className="font-medium text-[#3D7A68] hover:text-[#2F6152] hover:underline">
          Daftar
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

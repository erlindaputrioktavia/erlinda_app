'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { signOut } from '@/lib/actions/auth';
import { updateProfile } from '@/lib/actions/profile';
import { profileSchema, type ProfileValues } from '@/lib/validators';
import type { Profile } from '@/lib/types';

export function ProfileForm({ profile, email }: { profile: Profile; email: string }) {
  const [banner, setBanner] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: profile.full_name ?? '',
      emergency_months: String(profile.emergency_months ?? 6),
    },
  });

  const onSubmit = async (values: ProfileValues) => {
    setBusy(true);
    setBanner(null);
    const res = await updateProfile(values);
    setBusy(false);
    setBanner(
      res.ok
        ? { tone: 'ok', text: res.message ?? 'Profil diperbarui' }
        : { tone: 'err', text: res.error ?? 'Gagal menyimpan' }
    );
  };

  const onLogout = async () => {
    if (!window.confirm('Keluar dari akun ini?')) return;
    setLoggingOut(true);
    await signOut();
  };

  return (
    <div className="space-y-5">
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

      <div className="card">
        <h2 className="mb-4 text-base font-semibold text-slate-900">Profil Saya</h2>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="label">Nama Lengkap</label>
            <input className="input" {...register('full_name')} />
            {errors.full_name && (
              <p className="mt-1 text-xs text-[#B8506A]">{errors.full_name.message}</p>
            )}
          </div>

          <div>
            <label className="label">Email</label>
            <input className="input bg-[#F7F9F8]" value={email} disabled readOnly />
          </div>

          <div>
            <label className="label">Pengali Dana Darurat</label>
            <select className="input" {...register('emergency_months')}>
              <option value="3">3× pemasukan bulanan (minimal)</option>
              <option value="4">4× pemasukan bulanan</option>
              <option value="5">5× pemasukan bulanan</option>
              <option value="6">6× pemasukan bulanan (disarankan)</option>
            </select>
            {errors.emergency_months && (
              <p className="mt-1 text-xs text-[#B8506A]">{errors.emergency_months.message}</p>
            )}
            <p className="mt-1 text-xs text-slate-500">
              Target dana darurat Anda = pengali × rata-rata pemasukan 3 bulan terakhir.
              Skor kesehatan selalu memakai batas minimal 3×.
            </p>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#3D7A68] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#2F6152] disabled:opacity-60"
            >
              {busy ? 'Menyimpan…' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>

      <div className="card flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Sesi</h3>
          <p className="text-sm text-slate-500">Keluar dari Spendly di perangkat ini.</p>
        </div>
        <button
          onClick={onLogout}
          disabled={loggingOut}
          className="rounded-xl bg-[#B8506A] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#9E475D] disabled:opacity-60"
        >
          {loggingOut ? 'Keluar…' : 'Keluar (Logout)'}
        </button>
      </div>
    </div>
  );
}

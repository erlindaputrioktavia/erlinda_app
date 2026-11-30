import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ProfileForm } from '@/components/profile-form';
import type { Profile } from '@/lib/types';

export default async function ProfilePage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  const row: Profile = {
    id: user.id,
    full_name: profile?.full_name ?? null,
    emergency_months: profile?.emergency_months ?? 6,
    created_at: profile?.created_at ?? new Date().toISOString(),
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 md:text-2xl">Profil</h1>
        <p className="text-sm text-slate-500">
          Kelola nama, pengali dana darurat, dan sesi akun Anda.
        </p>
      </div>

      <ProfileForm profile={row} email={user.email ?? '-'} />
    </div>
  );
}

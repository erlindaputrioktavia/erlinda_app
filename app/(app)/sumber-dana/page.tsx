import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { SourceManager } from '@/components/source-manager';
import type { SourceBalance } from '@/lib/types';

export default async function SourcesPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data } = await supabase
    .from('v_source_balances')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at');

  const sources = (data ?? []) as SourceBalance[];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 md:text-2xl">Sumber Dana</h1>
        <p className="text-sm text-slate-500">
          Dompet, rekening, e-wallet — saldo dihitung otomatis dari transaksi.
        </p>
      </div>

      <SourceManager sources={sources} />
    </div>
  );
}

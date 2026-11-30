import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { SavingsManager, type GoalRow } from '@/components/savings-manager';
import { toNum } from '@/lib/format';
import type { SavingsContribution, SavingsGoal, Source } from '@/lib/types';

export default async function SavingsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [goalRes, contribSumRes, contribRes, srcRes] = await Promise.all([
    supabase
      .from('savings_goals')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at'),
    supabase.from('savings_contributions').select('goal_id, amount').eq('user_id', user.id),
    supabase
      .from('savings_contributions')
      .select('*, savings_goals(name, type), sources(name)')
      .eq('user_id', user.id)
      .order('contributed_at', { ascending: false })
      .limit(30),
    supabase.from('sources').select('*').order('created_at'),
  ]);

  const goals = (goalRes.data ?? []) as SavingsGoal[];
  const sums = (contribSumRes.data ?? []) as Array<{ goal_id: string; amount: number }>;
  const contributions = (contribRes.data ?? []) as SavingsContribution[];
  const sources = (srcRes.data ?? []) as Source[];

  const collectedByGoal = new Map<string, number>();
  for (const row of sums) {
    collectedByGoal.set(
      row.goal_id,
      (collectedByGoal.get(row.goal_id) ?? 0) + toNum(row.amount)
    );
  }

  const goalRows: GoalRow[] = goals.map((g) => ({
    ...g,
    collected: collectedByGoal.get(g.id) ?? 0,
  }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 md:text-2xl">Target Tabungan</h1>
        <p className="text-sm text-slate-500">
          Dana darurat (3–6× pemasukan) dan tabungan lanjutan (24× pemasukan) — setoran
          mengurangi saldo sumber dana.
        </p>
      </div>

      <SavingsManager goals={goalRows} sources={sources} contributions={contributions} />
    </div>
  );
}

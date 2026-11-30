'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ResponsiveContainer,
} from 'recharts';
import { formatRupiah, monthShortName, toNum } from '@/lib/format';
import type { CashflowRow } from '@/lib/types';

const compactId = (v: number) => {
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toLocaleString('id-ID')} jt`;
  if (Math.abs(v) >= 1_000) return `${(v / 1_000).toLocaleString('id-ID')} rb`;
  return String(v);
};

export function CashflowChart({ data }: { data: CashflowRow[] }) {
  const rows = data.map((r) => ({
    name: monthShortName(Number(r.month)),
    pemasukan: toNum(r.income),
    pengeluaran: toNum(r.expense),
  }));

  const totalIn = rows.reduce((s, r) => s + r.pemasukan, 0);
  const totalOut = rows.reduce((s, r) => s + r.pengeluaran, 0);

  return (
    <div>
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
            <YAxis tickFormatter={compactId} tick={{ fontSize: 11 }} width={52} />
            <Tooltip
              formatter={(value, name) => [
                formatRupiah(Number(value)),
                name === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran',
              ]}
              cursor={{ fill: 'rgba(99,102,241,0.06)' }}
            />
            <Legend
              formatter={(value) =>
                value === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'
              }
            />
            <Bar dataKey="pemasukan" name="pemasukan" fill="#10b981" radius={[4, 4, 0, 0]} />
            <Bar dataKey="pengeluaran" name="pengeluaran" fill="#ef4444" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-medium text-indigo-600">
          Lihat angka (aksesibilitas)
        </summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-1.5 pr-3 font-medium">Bulan</th>
                <th className="py-1.5 pr-3 text-right font-medium">Pemasukan</th>
                <th className="py-1.5 text-right font-medium">Pengeluaran</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name} className="border-b border-slate-100">
                  <td className="py-1.5 pr-3 text-slate-700">{r.name}</td>
                  <td className="py-1.5 pr-3 text-right tabular-nums text-emerald-600">
                    {formatRupiah(r.pemasukan)}
                  </td>
                  <td className="py-1.5 text-right tabular-nums text-red-600">
                    {formatRupiah(r.pengeluaran)}
                  </td>
                </tr>
              ))}
              <tr className="font-semibold text-slate-800">
                <td className="py-1.5 pr-3">Total</td>
                <td className="py-1.5 pr-3 text-right tabular-nums text-emerald-600">
                  {formatRupiah(totalIn)}
                </td>
                <td className="py-1.5 text-right tabular-nums text-red-600">
                  {formatRupiah(totalOut)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

'use client';

import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { formatRupiah, toNum } from '@/lib/format';
import type { ExpenseDistributionRow } from '@/lib/types';

const COLORS = [
  '#3D7A68',
  '#E598AB',
  '#529480',
  '#B8506A',
  '#7FB3A3',
  '#F0B6C5',
  '#2F6152',
  '#9E475D',
  '#A8CBBF',
  '#8FA39C',
];

interface PieLabelProps {
  cx?: number;
  cy?: number;
  midAngle?: number;
  innerRadius?: number;
  outerRadius?: number;
  percent?: number;
}

// Param bertipe `any` agar kompatibel dengan tipe label internal Recharts
function renderPieLabel(rawProps: any) {
  const {
    cx = 0,
    cy = 0,
    midAngle = 0,
    innerRadius = 0,
    outerRadius = 0,
    percent = 0,
  } = rawProps as PieLabelProps;
  if (percent < 0.05) return null;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.55;
  const x = cx + radius * Math.cos((-midAngle * Math.PI) / 180);
  const y = cy + radius * Math.sin((-midAngle * Math.PI) / 180);
  return (
    <text
      x={x}
      y={y}
      fill="#ffffff"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={12}
      fontWeight={600}
    >
      {Math.round(percent * 100)}%
    </text>
  );
}

export function ExpensePieChart({ data }: { data: ExpenseDistributionRow[] }) {
  const rows = data.map((d) => ({
    category: d.category,
    total: toNum(d.total),
    percentage: toNum(d.percentage),
  }));

  const total = rows.reduce((s, r) => s + r.total, 0);
  const topCategory = rows[0]?.category;

  if (rows.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-[#D4DFD9] bg-[#F7F9F8] px-4 py-10 text-center text-sm text-[#64746E]">
        Belum ada pengeluaran pada bulan ini.
      </p>
    );
  }

  return (
    <div>
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={rows}
              dataKey="total"
              nameKey="category"
              innerRadius={55}
              outerRadius={95}
              paddingAngle={2}
              label={renderPieLabel}
              labelLine={false}
            >
              {rows.map((r, i) => (
                <Cell
                  key={r.category}
                  fill={COLORS[i % COLORS.length]}
                  stroke={i === 0 ? '#2F6152' : '#ffffff'}
                  strokeWidth={i === 0 ? 2 : 1}
                />
              ))}
            </Pie>
            <Tooltip
              formatter={(value, name) => [formatRupiah(Number(value)), String(name)]}
            />
            <Legend
              formatter={(value) => {
                const row = rows.find((r) => r.category === value);
                return row
                  ? `${row.category} — ${formatRupiah(row.total)} (${row.percentage}%)`
                  : String(value);
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#E4EBE7] text-left text-xs text-[#64746E]">
              <th className="py-1.5 pr-3 font-medium">Kategori</th>
              <th className="py-1.5 pr-3 text-right font-medium">Nominal</th>
              <th className="py-1.5 text-right font-medium">Persentase</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.category}
                className={`border-b border-[#E4EBE7]/60 ${
                  r.category === topCategory ? 'font-semibold text-slate-900' : 'text-slate-700'
                }`}
              >
                <td className="py-1.5 pr-3">
                  {r.category}
                  {r.category === topCategory && (
                    <span className="ml-1.5 rounded-full bg-[#FCEBEF] px-1.5 py-0.5 text-[10px] font-medium text-[#9E475D]">
                      terbesar
                    </span>
                  )}
                </td>
                <td className="py-1.5 pr-3 text-right tabular-nums">
                  {formatRupiah(r.total)}
                </td>
                <td className="py-1.5 text-right tabular-nums">{r.percentage}%</td>
              </tr>
            ))}
            <tr className="font-semibold text-slate-900">
              <td className="py-1.5 pr-3">Total</td>
              <td className="py-1.5 pr-3 text-right tabular-nums">{formatRupiah(total)}</td>
              <td className="py-1.5 text-right tabular-nums">100%</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

'use client';

import { useRouter, usePathname } from 'next/navigation';

export interface SelectOption {
  value: string;
  label: string;
}

/**
 * Select filter yang langsung memperbarui query string (?month=&category=…)
 * tanpa tombol terapkan — halaman di-render ulang oleh server.
 */
export function AutoSubmitSelect({
  param,
  value,
  options,
  label,
}: {
  param: string;
  value: string;
  options: SelectOption[];
  label?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <div className="min-w-0">
      {label && <span className="mb-1 block text-xs font-medium text-slate-500">{label}</span>}
      <select
        className="input py-1.5 text-sm"
        value={value}
        onChange={(e) => {
          const params = new URLSearchParams(window.location.search);
          if (e.target.value) params.set(param, e.target.value);
          else params.delete(param);
          const qs = params.toString();
          router.push(qs ? `${pathname}?${qs}` : pathname);
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

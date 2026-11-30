'use client';

import { forwardRef, type InputHTMLAttributes } from 'react';
import { formatNumberId } from '@/lib/format';

/**
 * Input nominal yang memformat ribuan saat mengetik (PRD §5).
 * Nilai form berupa string berformat ("1.000.000"); parse dengan parseRupiah().
 */
export const MoneyInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function MoneyInput({ onChange, ...props }, ref) {
    return (
      <input
        ref={ref}
        inputMode="numeric"
        placeholder="0"
        {...props}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '');
          e.target.value = digits ? formatNumberId(Number(digits)) : '';
          onChange?.(e);
        }}
      />
    );
  }
);

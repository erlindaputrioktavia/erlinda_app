// Komponen UI dasar — gaya ringkas ala shadcn/ui dengan Tailwind murni.

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-[#3D7A68] text-white hover:bg-[#2F6152]',
  secondary: 'border border-[#E4EBE7] bg-[#FFFFFF] text-[#2F6152] hover:bg-[#F1F5F3]',
  danger: 'bg-[#B8506A] text-white hover:bg-[#9E475D]',
  ghost: 'text-[#64746E] hover:bg-[#F1F5F3]',
};

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:opacity-60 ${BUTTON_VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

export function Input({
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`input ${className}`} {...props} />;
}

export function Select({
  className = '',
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`input ${className}`} {...props}>
      {children}
    </select>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>;
}

export function CardTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 text-base font-semibold text-slate-900">{children}</h2>;
}

type BadgeTone = 'slate' | 'sage' | 'pink';

const BADGE_TONES: Record<BadgeTone, string> = {
  slate: 'bg-[#F1F5F3] text-[#64746E]',
  sage: 'bg-[#E3EFEA] text-[#275245]',
  pink: 'bg-[#FCEBEF] text-[#9E475D]',
};

export function Badge({
  tone = 'slate',
  children,
}: {
  tone?: BadgeTone;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${BADGE_TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#D4DFD9] bg-[#FFFFFF] px-4 py-8 text-center text-sm text-[#64746E]">
      {message}
    </div>
  );
}

export function Spinner({ label = 'Memuat…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-[#64746E]">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#E4EBE7] border-t-[#3D7A68]" />
      {label}
    </div>
  );
}

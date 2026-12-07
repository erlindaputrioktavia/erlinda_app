// Konstanta aplikasi — kategori sistem tetap (PRD FR-3.2 & FR-4.2)

export const INCOME_CATEGORIES = [
  'Penghasilan Tambahan',
  'Uang Saku dari Orangtua',
] as const;

export const EXPENSE_CATEGORIES = [
  'Kebutuhan Pribadi',
  'Makan Minum',
  'Kesehatan',
  'Transportasi',
  'Lain-lain',
] as const;

export const SOURCE_TYPES = [
  { value: 'dompet', label: 'Dompet' },
  { value: 'rekening', label: 'Rekening' },
  { value: 'e-wallet', label: 'E-Wallet' },
  { value: 'lainnya', label: 'Lainnya' },
] as const;

export const GOAL_TYPES = [
  { value: 'dana_darurat', label: 'Dana Darurat' },
  { value: 'tabungan', label: 'Tabungan' },
  { value: 'lainnya', label: 'Lainnya' },
] as const;

export const ALERT_THRESHOLDS = [50, 80, 100, 101] as const;

export const ALERT_LEVEL_LABEL: Record<string, string> = {
  info: 'Info',
  warning: 'Peringatan',
  danger: 'Bahaya',
};

export const HEALTH_LABELS = [
  { min: 0, max: 39, label: 'Perlu Perhatian', color: 'text-[#B8506A]', bg: 'bg-[#B8506A]' },
  { min: 40, max: 69, label: 'Cukup Sehat', color: 'text-[#9E475D]', bg: 'bg-[#E598AB]' },
  { min: 70, max: 100, label: 'Sehat', color: 'text-[#3D7A68]', bg: 'bg-[#3D7A68]' },
] as const;

export function healthLabel(score: number) {
  return (
    HEALTH_LABELS.find((h) => score >= h.min && score <= h.max) ?? HEALTH_LABELS[0]
  );
}

export const STAGES = [
  { key: 'dana_darurat', label: 'Dana Darurat' },
  { key: 'tabungan', label: 'Tabungan' },
  { key: 'investasi', label: 'Investasi' },
] as const;

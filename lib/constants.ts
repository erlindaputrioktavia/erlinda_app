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
  { min: 0, max: 39, label: 'Perlu Perhatian', color: 'text-red-600', bg: 'bg-red-500' },
  { min: 40, max: 69, label: 'Cukup Sehat', color: 'text-amber-600', bg: 'bg-amber-500' },
  { min: 70, max: 100, label: 'Sehat', color: 'text-emerald-600', bg: 'bg-emerald-500' },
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

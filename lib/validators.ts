import { z } from 'zod';
import { parseRupiah } from '@/lib/format';

// ---------- Autentikasi ----------

export const loginSchema = z.object({
  email: z.string().email('Email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    full_name: z.string().min(2, 'Nama minimal 2 karakter').max(100),
    email: z.string().email('Email tidak valid'),
    password: z.string().min(6, 'Password minimal 6 karakter').max(72),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    message: 'Konfirmasi password tidak sama',
    path: ['confirm'],
  });
export type RegisterValues = z.infer<typeof registerSchema>;

// ---------- Sumber dana ----------

export const sourceSchema = z.object({
  name: z.string().min(1, 'Nama wajib diisi').max(50),
  type: z.enum(['dompet', 'rekening', 'e-wallet', 'lainnya']),
  initial_balance: z
    .string()
    .refine((v) => parseRupiah(v) >= 0, 'Saldo awal tidak valid'),
});
export type SourceValues = z.infer<typeof sourceSchema>;

// ---------- Transaksi ----------

const amountString = z
  .string()
  .min(1, 'Nominal wajib diisi')
  .refine((v) => parseRupiah(v) > 0, 'Nominal harus lebih dari 0')
  .refine((v) => parseRupiah(v) <= 999_999_999_999_999, 'Nominal terlalu besar');

export const transactionSchema = z.object({
  source_id: z.string().uuid('Sumber dana wajib dipilih'),
  category_id: z.string().uuid('Kategori wajib dipilih'),
  amount: amountString,
  note: z.string().max(500).optional().or(z.literal('')),
  // input datetime-local: yyyy-MM-ddTHH:mm (disimpan & ditampilkan sebagai dd/MM/yyyy HH:mm WIB)
  transaction_at: z
    .string()
    .min(1, 'Tanggal & jam wajib diisi')
    .refine((v) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v), 'Tanggal & jam tidak valid'),
  force: z.boolean().optional(),
});
export type TransactionValues = z.infer<typeof transactionSchema>;

// ---------- Anggaran ----------

export const budgetSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Format bulan yyyy-MM'),
  category_id: z.string().optional().or(z.literal('')), // '' = anggaran total
  amount_limit: amountString,
});
export type BudgetValues = z.infer<typeof budgetSchema>;

// ---------- Target tabungan ----------

export const goalSchema = z.object({
  name: z.string().min(1, 'Nama target wajib diisi').max(80),
  type: z.enum(['dana_darurat', 'tabungan', 'lainnya']),
  target_amount: amountString,
  deadline: z.string().optional().or(z.literal('')), // yyyy-MM-dd
});
export type GoalValues = z.infer<typeof goalSchema>;

export const contributionSchema = z.object({
  goal_id: z.string().uuid(),
  source_id: z.string().uuid('Sumber dana wajib dipilih'),
  direction: z.enum(['setor', 'ambil']),
  amount: amountString,
  note: z.string().max(500).optional().or(z.literal('')),
  contributed_at: z
    .string()
    .min(1, 'Tanggal wajib diisi')
    .refine((v) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v), 'Tanggal & jam tidak valid'),
  force: z.boolean().optional(),
});
export type ContributionValues = z.infer<typeof contributionSchema>;

// ---------- Profil ----------

export const profileSchema = z.object({
  full_name: z.string().min(2, 'Nama minimal 2 karakter').max(100),
  emergency_months: z
    .string()
    .refine((v) => ['3', '4', '5', '6'].includes(v), 'Pilih pengali 3–6'),
});
export type ProfileValues = z.infer<typeof profileSchema>;

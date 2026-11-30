// Utilitas format — Aturan bisnis PRD §5:
// Uang: Rp 9.000.000,- | Tanggal: dd/MM/yyyy HH:mm (WIB / Asia/Jakarta)

export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export const formatRupiah = (n: number) =>
  `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(n)},-`;

/** Format angka pola Indonesia tanpa awalan "Rp" (untuk input display). */
export const formatNumberId = (n: number) =>
  new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(n);

/** `dd/MM/yyyy HH:mm` — zona waktu Asia/Jakarta. */
export function formatDateTime(d: Date | string): string {
  const date = typeof d === 'string' ? new Date(d) : d;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (t: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === t)?.value ?? '';
  return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')}`;
}

/** `dd/MM/yyyy` — zona waktu Asia/Jakarta. */
export function formatDate(d: Date | string): string {
  const date = typeof d === 'string' ? new Date(d) : d;
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

/** Buang semua karakter non-angka → number (PRD §5). */
export const parseRupiah = (s: string) => Number(s.replace(/\D/g, '')) || 0;

/** Input value `dd/MM/yyyy HH:mm` → string ISO (UTC) untuk disimpan ke timestamptz. */
export function parseDateTimeId(s: string): string | null {
  const m = s.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})[ ,]+(\d{2}):(\d{2})$/);
  if (!m) return null;
  const [, dd, mm, yyyy, hh, mi] = m;
  const iso = `${yyyy}-${mm}-${dd}T${hh}:${mi}:00+07:00`;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Date → value input `datetime-local` dalam zona WIB. */
export function toDatetimeLocalWIB(d: Date | string = new Date()): string {
  const date = typeof d === 'string' ? new Date(d) : d;
  const shifted = new Date(date.getTime() + WIB_OFFSET_MS);
  return shifted.toISOString().slice(0, 16); // yyyy-MM-ddTHH:mm
}

/** Value input `datetime-local` (diasumsikan jam WIB) → ISO string UTC. */
export function fromDatetimeLocalWIB(value: string): string | null {
  if (!value) return null;
  const date = new Date(`${value}:00+07:00`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * Awal & akhir bulan (zona Asia/Jakarta) sebagai ISO UTC.
 * Dipakai filter "bulan berjalan" di query.
 */
export function monthRangeWIB(ref: Date = new Date()): { start: string; end: string } {
  const shifted = new Date(ref.getTime() + WIB_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = shifted.getUTCMonth();
  const start = new Date(Date.UTC(y, m, 1) - WIB_OFFSET_MS);
  const end = new Date(Date.UTC(y, m + 1, 1) - WIB_OFFSET_MS);
  return { start: start.toISOString(), end: end.toISOString() };
}

/** "yyyy-MM" (kunci bulan) dari tanggal apa pun dalam WIB. */
export function monthKeyWIB(ref: Date = new Date()): string {
  const shifted = new Date(ref.getTime() + WIB_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

/** "yyyy-MM-01" (format date Postgres) dari kunci bulan. */
export function monthStartISO(monthKey: string): string {
  return `${monthKey}-01`;
}

/** Rentang ISO UTC untuk sebuah kunci bulan "yyyy-MM" (zona Asia/Jakarta). */
export function monthKeyRangeWIB(monthKey: string): { start: string; end: string } {
  const [y, m] = monthKey.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1) - WIB_OFFSET_MS);
  const end = new Date(Date.UTC(y, m, 1) - WIB_OFFSET_MS);
  return { start: start.toISOString(), end: end.toISOString() };
}

/** Daftar kunci bulan: n bulan terakhir termasuk bulan berjalan. */
export function lastMonthKeys(n: number, ref: Date = new Date()): string[] {
  const shifted = new Date(ref.getTime() + WIB_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = shifted.getUTCMonth();
  const keys: string[] = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(Date.UTC(y, m - i, 1));
    keys.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  return keys;
}

const MONTH_NAMES_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

/** "Nov 2026" → "November 2026". */
export function monthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  const idx = Number(m) - 1;
  return `${MONTH_NAMES_ID[idx] ?? m} ${y}`;
}

/** Nama pendek bulan untuk sumbu grafik (1–12). */
export function monthShortName(month: number): string {
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return names[month - 1] ?? String(month);
}

/** Angka aman dari respons Postgres (numeric bisa berupa string). */
export function toNum(v: unknown): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') return Number(v) || 0;
  return 0;
}

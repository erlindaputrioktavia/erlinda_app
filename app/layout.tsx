import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'KeuanganKu — Catatan Keuangan Personal',
  description:
    'Aplikasi pencatatan pemasukan & pengeluaran harian, anggaran, target tabungan, dan analisis kesehatan keuangan.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}

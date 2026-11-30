# KeuanganKu — Aplikasi Keuangan Personal

Aplikasi pencatatan pemasukan & pengeluaran harian, anggaran + Smart Spending Alert
real-time, target tabungan, dan analisis kesehatan keuangan.
Dibangun sesuai PRD: **Next.js 14 (App Router, TypeScript) + Supabase (Auth, Postgres, RLS, Realtime)**.

---

## Prasyarat

- **Node.js ≥ 18.17** (disarankan LTS 20/22) — mesin ini masih memakai Node v14 dari Laragon,
  silakan install Node LTS lebih dulu (mis. `winget install OpenJS.NodeJS.LTS`).
- Akun [Supabase Cloud](https://supabase.com) (project baru).

---

## A. Setup Supabase Cloud (lakukan dulu)

1. **Buat project** baru di dashboard Supabase (pilih region terdekat, mis. `Southeast Asia`).
2. Buka **SQL Editor** → **New query** → salin **seluruh isi**
   [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) → **Run**.
   - Berisi: 8 tabel + enum, trigger profil otomatis, trigger Smart Spending Alert,
     fungsi analisis (`get_financial_health`, `get_monthly_cashflow`,
     `get_expense_distribution`), view saldo sumber dana, RLS, dan Realtime publication.
3. Masih di SQL Editor, jalankan **seluruh isi**
   [`supabase/seed.sql`](supabase/seed.sql) → **Run**.
   - Membuat kategori tetap + akun demo **`demo@keuanganku.test` / `Demo12345!`**
     + data contoh (transaksi 6 bulan, anggaran, notifikasi 50%/80% otomatis).
   - Jika pembuatan user demo ditolak (mis. email confirmation dipaksa), buat manual:
     **Authentication → Users → Add user** (email `demo@keuanganku.test`, password
     `Demo12345!`, *Auto Confirm* aktif), lalu jalankan ulang `seed.sql`.
4. **Authentication → Providers → Email**: untuk dev, nonaktifkan *Confirm email*
   agar pendaftaran langsung bisa login (atau tetap aktifkan — aplikasi menampilkan
   instruksi konfirmasi).
5. Ambil kredensial: **Project Settings → API** → `Project URL` dan `anon public` key.

## B. Setup Aplikasi

```powershell
# 1. Dependency
npm install

# 2. Environment
copy .env.local.example .env.local   # lalu isi URL & anon key dari langkah A.5
#    NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
#    NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...

# 3. Jalankan
npm run dev
```

Buka <http://localhost:3000>, login dengan akun demo
**`demo@keuanganku.test` / `Demo12345!`**, atau daftar akun baru.

### Verifikasi cepat

| Uji | Langkah |
| --- | --- |
| Isolasi data | Daftar 2 akun berbeda — data akun 1 tidak muncul di akun 2 (RLS) |
| Format | Semua nominal `Rp 9.000.000,-`, semua tanggal `dd/MM/yyyy HH:mm` (WIB) |
| Alert | Catat pengeluaran sampai lewat 50/80/100% anggaran → tepat satu notifikasi per ambang, toast muncul **tanpa refresh** |
| Saldo | Ubah sumber dana → total saldo di ringkasan ikut berubah |
| Grafik | `/analisis`: bar chart 12 bulan; pie chart persentase berjumlah 100% |
| Skor | Setor ke dana darurat di `/tabungan` → health score naik di `/analisis` |
| Dashboard | `/` menampilkan 10 transaksi terakhir gabungan pemasukan & pengeluaran |

---

## Struktur Proyek

```
app/
  layout.tsx, globals.css
  (auth)/login, register        # autentikasi
  (app)/                        # dilindungi middleware
    page.tsx                    # Ringkasan (dashboard)
    pemasukan, pengeluaran      # daftar + CRUD transaksi + filter bulan/kategori/sumber
    sumber-dana                 # dompet/rekening/e-wallet
    anggaran                    # anggaran bulanan + riwayat notifikasi
    tabungan                    # target & setoran/penarikan
    analisis                    # health score, bar chart, pie chart
    profil                      # nama, pengali dana darurat, logout
components/                     # UI, form, manajer halaman, charts, notification-bell
lib/
  supabase/{client,server,middleware}.ts
  actions/*.ts                  # server actions (validasi zod + RLS)
  format.ts                     # rupiah, tanggal WIB, batas bulan Asia/Jakarta
  validators.ts, constants.ts, types.ts
middleware.ts                   # proteksi rute (FR-1.2)
supabase/
  migrations/0001_init.sql      # skema lengkap → jalankan di SQL Editor
  seed.sql                      # data contoh + akun demo
```

## Catatan Penting

- **Tidak pernah** memakai `service_role` di klien — semua akses lewat `anon` + RLS.
- Saldo dihitung dari transaksi (view `v_source_balances`), bukan disimpan,
  sehingga selalu konsisten.
- Notifikasi yang sudah terkirim **tidak dihapus** bila transaksi diubah/dihapus —
  sesuai catatan risiko di PRD §13.
- Seed `auth.users` hanya untuk lingkungan dev — jangan dijalankan di produksi.
- Realtime notifikasi memakai tabel `notifications` yang sudah ditambahkan ke
  publication `supabase_realtime` oleh migrasi.
- Waktu seluruh aplikasi memakai zona **Asia/Jakarta (WIB)**; batas bulan anggaran
  dihitung dalam WIB.

# PRD & Rancangan Database – Aplikasi Keuangan Personal

Stack: Next.js (App Router) + Supabase (Auth, Postgres, Realtime)

## 1. Ringkasan Produk

**Nama kerja:** KeuanganKu

**Tujuan:** membantu pengguna (mahasiswa/pemula) mencatat pemasukan dan pengeluaran harian, mengelola sumber dana (dompet, rekening), membuat target tabungan, memantau kesehatan keuangan, dan mendapat peringatan otomatis saat pengeluaran mendekati atau melewati anggaran.

**Masalah yang diselesaikan:** uang habis tanpa tahu ke mana perginya, tidak ada target dana darurat/tabungan, dan tidak ada peringatan dini saat boros.

**Pengguna utama:** individu dengan pemasukan tidak tetap (uang saku, penghasilan tambahan) yang ingin disiplin finansial.

## 2. Ruang Lingkup

**Termasuk (MVP):**

- Login/registrasi (email + password) dengan Supabase Auth
- Kelola sumber dana (tambah, ubah, nonaktifkan)
- Pencatatan pemasukan & pengeluaran (tanggal + jam, kategori, catatan)
- Anggaran bulanan dan Smart Spending Alert
- Target tabungan (dana darurat, tabungan)
- Ringkasan (dashboard)
- Analisis: financial health score, bar chart arus kas tahunan, pie chart distribusi pengeluaran

**Tidak termasuk (di luar MVP):** multi-mata uang, transfer antar-akun pengguna, impor mutasi bank, notifikasi push/email, aplikasi mobile native, fitur investasi (hanya dipandu tahapannya).

## 3. Tech Stack

| Lapisan | Pilihan |
| --- | --- |
| Framework | Next.js 14+ (App Router, TypeScript) |
| Auth & DB | Supabase (Postgres + RLS) |
| Klien Supabase | `@supabase/ssr`, `@supabase/supabase-js` |
| UI | Tailwind CSS + shadcn/ui |
| Form & validasi | react-hook-form + zod |
| Grafik | Recharts |
| Tanggal | date-fns (zona waktu Asia/Jakarta) |
| Notifikasi real-time | Supabase Realtime (tabel `notifications`) |

## 4. Kebutuhan Fungsional

### FR-1 Autentikasi

- FR-1.1 Pengguna dapat mendaftar dan login dengan email + password.
- FR-1.2 Semua halaman selain `/login` dan `/register` dilindungi middleware; pengguna belum login diarahkan ke `/login`.
- FR-1.3 Saat registrasi, trigger database otomatis membuat baris `profiles`.
- FR-1.4 Logout tersedia di menu profil.
- FR-1.5 Setiap data hanya dapat diakses pemiliknya (Row Level Security).

### FR-2 Sumber Dana

- FR-2.1 Pengguna dapat menambah sumber dana dengan nama, tipe (`dompet`, `rekening`, `e-wallet`, `lainnya`), dan saldo awal.
- FR-2.2 Sumber dana dapat diedit (nama, tipe, saldo awal) dan dinonaktifkan. Sumber yang sudah punya transaksi tidak boleh dihapus permanen, hanya dinonaktifkan.
- FR-2.3 Saldo setiap sumber dihitung: saldo awal + total pemasukan − total pengeluaran − setoran bersih ke target tabungan.

### FR-3 Pemasukan

- FR-3.1 Field: sumber dana, kategori, nominal, tanggal & jam transaksi (`dd/mm/yyyy HH:mm`), catatan (opsional).
- FR-3.2 Kategori pemasukan (tetap): **Penghasilan Tambahan**, **Uang Saku dari Orangtua**.
- FR-3.3 Pengguna dapat melihat daftar (filter bulan, kategori, sumber), mengubah, dan menghapus transaksi.

### FR-4 Pengeluaran

- FR-4.1 Field sama dengan pemasukan.
- FR-4.2 Kategori pengeluaran (tetap): **Kebutuhan Pribadi**, **Makan Minum**, **Kesehatan**, **Transportasi**, **Lain-lain**.
- FR-4.3 Pengeluaran tidak boleh membuat saldo sumber dana menjadi negatif (validasi dengan peringatan; keputusan akhir bisa dikonfirmasi pengguna).

### FR-5 Pencatatan Waktu

- FR-5.1 `transaction_at` = waktu terjadinya transaksi (diisi pengguna, default saat ini).
- FR-5.2 `created_at` = waktu pencatatan oleh sistem (datetime otomatis, tidak bisa diubah pengguna).

### FR-6 Anggaran & Smart Spending Alert

- FR-6.1 Pengguna menetapkan anggaran bulanan: total (semua kategori) dan/atau per kategori pengeluaran.
- FR-6.2 Notifikasi dibuat otomatis oleh database (trigger) setiap ada pengeluaran baru atau pengeluaran diubah, berdasarkan persentase = pengeluaran bulan berjalan / batas anggaran.
- FR-6.3 Tingkat notifikasi, masing-masing hanya muncul **sekali per anggaran per bulan**:

| Ambang | Tingkat | Pesan |
| --- | --- | --- |
| ≥ 50% | info | "Pengeluaranmu sudah mencapai setengah dari anggaran. Tetap perhatikan penggunaan uangmu!" |
| ≥ 80% | warning | "Pengeluaranmu mulai meningkat dan sudah mendekati batas anggaran. Yuk, kurangi pengeluaran yang kurang diperlukan!" |
| ≥ 100% | danger | "Anggaranmu sudah habis. Perhatikan pengeluaran berikutnya agar tidak semakin melebihi batas." |
| > 100% | danger | "Pengeluaranmu telah melebihi anggaran yang ditentukan. Coba evaluasi kembali pengeluaran bulan ini." |

- FR-6.4 Notifikasi tampil real-time (toast + ikon lonceng dengan jumlah belum dibaca) tanpa refresh halaman, memakai Supabase Realtime.
- FR-6.5 Jika anggaran baru dibuat atau dinaikkan/diturunkan setelah ada pengeluaran, aplikasi memanggil `rpc('check_budget_alerts_for_budget')` agar pengecekan ulang terjadi.
- FR-6.6 Pengguna dapat menandai notifikasi sudah dibaca.

### FR-7 Target Tabungan

- FR-7.1 Target bertipe `dana_darurat`, `tabungan`, atau `lainnya`, dengan nama, nominal target, dan tenggat (opsional).
- FR-7.2 Setoran/penarikan dicatat di `savings_contributions` dan mengurangi/menambah saldo sumber dana terkait.
- FR-7.3 Target `dana_darurat` dan `tabungan` dibuat otomatis untuk pengguna baru (nominal dihitung dari pemasukan, lihat FR-8).

### FR-8 Analisis & Financial Health Score

- FR-8.1 **Dasar pemasukan bulanan** = rata-rata pemasukan 3 bulan penuh terakhir; jika belum ada, pakai pemasukan bulan berjalan.
- FR-8.2 **Dana darurat** = 3 sampai 6 kali pemasukan bulanan. Pengguna memilih pengali (default 6) di profil.
- FR-8.3 **Tabungan lanjutan** = 24 kali pemasukan bulanan, dimulai setelah dana darurat terpenuhi.
- FR-8.4 **Investasi** baru dianjurkan setelah dana darurat dan tabungan terpenuhi.
- FR-8.5 Tahap pengguna: `dana_darurat` → `tabungan` → `investasi`, ditampilkan sebagai stepper.
- FR-8.6 **Health score (0–100):**
  - 50 poin: progres dana darurat (saldo dana darurat / target minimal 3×)
  - 30 poin: progres tabungan (saldo tabungan / 24×)
  - 20 poin: rasio sisa bulan ini = 1 − (pengeluaran / pemasukan), dibatasi 0–1
  - Label: 0–39 *Perlu Perhatian*, 40–69 *Cukup Sehat*, 70–100 *Sehat*
- FR-8.7 **Bar chart arus kas**: 12 bulan dalam satu tahun, dua batang per bulan (pemasukan, pengeluaran), dengan pemilih tahun.
- FR-8.8 **Pie chart distribusi pengeluaran** per kategori untuk bulan terpilih, menampilkan nominal dan persentase; kategori terbesar disorot.

### FR-9 Ringkasan (Dashboard)

Menampilkan: total saldo (semua sumber aktif), pemasukan bulan ini, pengeluaran bulan ini, dana darurat (terkumpul/target), dana tabungan (terkumpul/target), dan **10 transaksi terakhir** (pemasukan dan pengeluaran digabung, urut `transaction_at` menurun), serta kartu notifikasi anggaran terbaru.

## 5. Aturan Format & Bisnis

- **Uang:** `Rp 9.000.000,-` (titik pemisah ribuan, akhiran `,-`). Disimpan sebagai `numeric(15,0)` (rupiah bulat), tidak pernah disimpan sebagai teks berformat. Input form memformat otomatis saat mengetik.
- **Tanggal & jam:** `dd/mm/yyyy HH:mm` (24 jam, WIB / Asia/Jakarta). Disimpan sebagai `timestamptz`.
- Nominal transaksi harus > 0.
- Pengguna hanya dapat memakai kategori sistem sesuai jenis transaksi (pemasukan/pengeluaran).
- Bulan anggaran dihitung berdasarkan `transaction_at` dalam zona Asia/Jakarta.

Utilitas format (`lib/format.ts`):

```ts
import { format } from 'date-fns';

export const formatRupiah = (n: number) =>
  `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(n)},-`;

export const formatDateTime = (d: Date | string) =>
  format(new Date(d), 'dd/MM/yyyy HH:mm');

export const parseRupiah = (s: string) => Number(s.replace(/\D/g, '')) || 0;
```

## 6. Kebutuhan Non-Fungsional

- **Keamanan:** RLS aktif di semua tabel; kunci `service_role` tidak pernah dipakai di klien; validasi zod di klien dan server action.
- **Performa:** halaman dashboard < 2 detik pada 10.000 transaksi (indeks pada `user_id, transaction_at`).
- **Responsif:** mobile-first, nyaman dipakai di ponsel.
- **Aksesibilitas:** kontras warna cukup, grafik disertai angka/legenda teks.
- **Bahasa:** seluruh antarmuka Bahasa Indonesia.

## 7. Struktur Halaman

| Route | Fungsi |
| --- | --- |
| `/login`, `/register` | Autentikasi |
| `/` (Ringkasan) | Dashboard |
| `/pemasukan` | Daftar & tambah pemasukan |
| `/pengeluaran` | Daftar & tambah pengeluaran |
| `/sumber-dana` | Kelola dompet/rekening |
| `/anggaran` | Anggaran bulanan & riwayat notifikasi |
| `/tabungan` | Target dan setoran tabungan |
| `/analisis` | Health score, bar chart, pie chart |
| `/profil` | Nama, pengali dana darurat, logout |

Struktur folder:

```
app/
  (auth)/login, register
  (app)/page.tsx, pemasukan, pengeluaran, sumber-dana, anggaran, tabungan, analisis, profil
components/ (ui, charts, forms, notification-bell)
lib/ (supabase/client.ts, supabase/server.ts, format.ts, validators.ts)
middleware.ts
supabase/ (migrations/, seed.sql)
```

## 8. Rancangan Database

### 8.1 Relasi Antartabel

- `auth.users` 1—1 `profiles`
- `profiles` 1—N `sources`, `transactions`, `budgets`, `savings_goals`, `notifications`
- `categories` 1—N `transactions`, `budgets`
- `sources` 1—N `transactions`, `savings_contributions`
- `savings_goals` 1—N `savings_contributions`
- `budgets` 1—N `notifications`

### 8.2 Ringkasan Tabel

| Tabel | Isi |
| --- | --- |
| `profiles` | Data pengguna & pengaturan pengali dana darurat |
| `sources` | Sumber dana (dompet, rekening) |
| `categories` | Kategori tetap pemasukan/pengeluaran (global) |
| `transactions` | Pemasukan & pengeluaran |
| `budgets` | Anggaran bulanan (total atau per kategori) |
| `notifications` | Hasil Smart Spending Alert |
| `savings_goals` | Target tabungan |
| `savings_contributions` | Setoran/penarikan ke target tabungan |

### 8.3 Skema SQL (`supabase/migrations/0001_init.sql`)

```sql
create extension if not exists pgcrypto;

-- ENUM
create type tx_type as enum ('income', 'expense');
create type source_type as enum ('dompet', 'rekening', 'e-wallet', 'lainnya');
create type goal_type as enum ('dana_darurat', 'tabungan', 'lainnya');
create type alert_level as enum ('info', 'warning', 'danger');

-- PROFILES
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  emergency_months smallint not null default 6 check (emergency_months between 3 and 6),
  created_at timestamptz not null default now()
);

-- SOURCES
create table public.sources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  type source_type not null default 'dompet',
  initial_balance numeric(15,0) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- CATEGORIES (global, tetap)
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type tx_type not null,
  sort_order smallint not null default 0,
  unique (type, name)
);

-- TRANSACTIONS
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  source_id uuid not null references public.sources(id) on delete restrict,
  category_id uuid not null references public.categories(id),
  type tx_type not null,
  amount numeric(15,0) not null check (amount > 0),
  note text,
  transaction_at timestamptz not null default now(),  -- waktu kejadian (dd/mm/yyyy HH:mm)
  created_at timestamptz not null default now()       -- waktu pencatatan sistem
);
create index idx_tx_user_time on public.transactions (user_id, transaction_at desc);
create index idx_tx_user_type_time on public.transactions (user_id, type, transaction_at desc);
create index idx_tx_source on public.transactions (source_id);

-- BUDGETS (category_id null = anggaran total)
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category_id uuid references public.categories(id),
  month date not null check (month = date_trunc('month', month)::date),
  amount_limit numeric(15,0) not null check (amount_limit > 0),
  created_at timestamptz not null default now()
);
create unique index uq_budget on public.budgets (user_id, month, coalesce(category_id, '00000000-0000-0000-0000-000000000000'));

-- NOTIFICATIONS
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  budget_id uuid not null references public.budgets(id) on delete cascade,
  threshold smallint not null check (threshold in (50, 80, 100, 101)), -- 101 = melebihi 100%
  level alert_level not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  unique (budget_id, threshold)
);
create index idx_notif_user on public.notifications (user_id, is_read, created_at desc);

-- SAVINGS GOALS
create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  type goal_type not null default 'lainnya',
  target_amount numeric(15,0) not null check (target_amount > 0),
  deadline date,
  created_at timestamptz not null default now()
);

-- SAVINGS CONTRIBUTIONS (amount negatif = penarikan)
create table public.savings_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  goal_id uuid not null references public.savings_goals(id) on delete cascade,
  source_id uuid not null references public.sources(id) on delete restrict,
  amount numeric(15,0) not null check (amount <> 0),
  note text,
  contributed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index idx_contrib_goal on public.savings_contributions (goal_id);
```

### 8.4 Auth Trigger: Buat Profil Otomatis

```sql
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)));

  insert into public.sources (user_id, name, type) values
    (new.id, 'Dompet', 'dompet'),
    (new.id, 'Rekening Bank', 'rekening');

  insert into public.savings_goals (user_id, name, type, target_amount) values
    (new.id, 'Dana Darurat', 'dana_darurat', 1),
    (new.id, 'Tabungan', 'tabungan', 1);  -- nominal disesuaikan dari pemasukan oleh aplikasi
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

### 8.5 Smart Spending Alert (Trigger)

```sql
create or replace function public.run_budget_check(p_user uuid, p_month date)
returns void language plpgsql security definer set search_path = public as $$
declare
  r record; v_spent numeric; v_pct numeric; t smallint;
begin
  for r in select * from budgets where user_id = p_user and month = p_month loop
    select coalesce(sum(amount), 0) into v_spent
    from transactions
    where user_id = p_user and type = 'expense'
      and date_trunc('month', transaction_at at time zone 'Asia/Jakarta')::date = p_month
      and (r.category_id is null or category_id = r.category_id);

    v_pct := v_spent / r.amount_limit * 100;

    foreach t in array array[50, 80, 100, 101]::smallint[] loop
      if (t <= 100 and v_pct >= t) or (t = 101 and v_pct > 100) then
        insert into notifications (user_id, budget_id, threshold, level, message)
        values (
          p_user, r.id, t,
          case t when 50 then 'info' when 80 then 'warning' else 'danger' end::alert_level,
          case t
            when 50  then 'Pengeluaranmu sudah mencapai setengah dari anggaran. Tetap perhatikan penggunaan uangmu!'
            when 80  then 'Pengeluaranmu mulai meningkat dan sudah mendekati batas anggaran. Yuk, kurangi pengeluaran yang kurang diperlukan!'
            when 100 then 'Anggaranmu sudah habis. Perhatikan pengeluaran berikutnya agar tidak semakin melebihi batas.'
            else 'Pengeluaranmu telah melebihi anggaran yang ditentukan. Coba evaluasi kembali pengeluaran bulan ini.'
          end
        )
        on conflict (budget_id, threshold) do nothing;
      end if;
    end loop;
  end loop;
end $$;

create or replace function public.trg_tx_budget_check()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.type = 'expense' then
    perform run_budget_check(new.user_id,
      date_trunc('month', new.transaction_at at time zone 'Asia/Jakarta')::date);
  end if;
  return new;
end $$;

create trigger tx_budget_check
  after insert or update of amount, category_id, transaction_at, type on public.transactions
  for each row execute function public.trg_tx_budget_check();

-- dipanggil klien setelah anggaran dibuat/diubah
create or replace function public.check_budget_alerts_for_budget(p_budget uuid)
returns void language plpgsql security definer set search_path = public as $$
declare b budgets;
begin
  select * into b from budgets where id = p_budget and user_id = auth.uid();
  if found then perform run_budget_check(b.user_id, b.month); end if;
end $$;
```

### 8.6 View & Fungsi Analisis

```sql
-- Saldo tiap sumber dana
create or replace view public.v_source_balances with (security_invoker = true) as
select s.id, s.user_id, s.name, s.type, s.is_active,
  s.initial_balance
  + coalesce((select sum(amount) from transactions t where t.source_id = s.id and t.type = 'income'), 0)
  - coalesce((select sum(amount) from transactions t where t.source_id = s.id and t.type = 'expense'), 0)
  - coalesce((select sum(amount) from savings_contributions c where c.source_id = s.id), 0) as balance
from sources s;

-- Arus kas bulanan dalam satu tahun
create or replace function public.get_monthly_cashflow(p_year int)
returns table (month int, income numeric, expense numeric)
language sql stable security invoker as $$
  select m as month,
    coalesce(sum(t.amount) filter (where t.type = 'income'), 0),
    coalesce(sum(t.amount) filter (where t.type = 'expense'), 0)
  from generate_series(1, 12) m
  left join transactions t
    on t.user_id = auth.uid()
   and extract(year from t.transaction_at at time zone 'Asia/Jakarta') = p_year
   and extract(month from t.transaction_at at time zone 'Asia/Jakarta') = m
  group by m order by m;
$$;

-- Distribusi pengeluaran per kategori (untuk pie chart)
create or replace function public.get_expense_distribution(p_month date)
returns table (category text, total numeric, percentage numeric)
language sql stable security invoker as $$
  with x as (
    select c.name, sum(t.amount) as total
    from transactions t join categories c on c.id = t.category_id
    where t.user_id = auth.uid() and t.type = 'expense'
      and date_trunc('month', t.transaction_at at time zone 'Asia/Jakarta')::date = date_trunc('month', p_month)::date
    group by c.name
  )
  select name, total, round(total * 100.0 / sum(total) over (), 1) from x order by total desc;
$$;

-- Financial health
create or replace function public.get_financial_health()
returns table (
  monthly_income numeric, emergency_min numeric, emergency_max numeric, emergency_target numeric,
  emergency_saved numeric, savings_target numeric, savings_saved numeric,
  stage text, score int
)
language plpgsql stable security invoker as $$
declare
  v_income numeric; v_mult smallint; v_em_saved numeric; v_sv_saved numeric;
  v_cur_in numeric; v_cur_out numeric; v_em_min numeric; v_sv_target numeric; v_score numeric;
begin
  select emergency_months into v_mult from profiles where id = auth.uid();

  select coalesce(avg(mtotal), 0) into v_income from (
    select sum(amount) as mtotal from transactions
    where user_id = auth.uid() and type = 'income'
      and transaction_at >= date_trunc('month', now()) - interval '3 months'
      and transaction_at <  date_trunc('month', now())
    group by date_trunc('month', transaction_at)
  ) q;

  select coalesce(sum(amount) filter (where type = 'income'), 0),
         coalesce(sum(amount) filter (where type = 'expense'), 0)
    into v_cur_in, v_cur_out
  from transactions
  where user_id = auth.uid() and transaction_at >= date_trunc('month', now());

  if v_income = 0 then v_income := v_cur_in; end if;

  select coalesce(sum(c.amount), 0) into v_em_saved from savings_contributions c
    join savings_goals g on g.id = c.goal_id where g.user_id = auth.uid() and g.type = 'dana_darurat';
  select coalesce(sum(c.amount), 0) into v_sv_saved from savings_contributions c
    join savings_goals g on g.id = c.goal_id where g.user_id = auth.uid() and g.type = 'tabungan';

  v_em_min := v_income * 3;
  v_sv_target := v_income * 24;

  v_score := 50 * least(case when v_em_min = 0 then 0 else v_em_saved / v_em_min end, 1)
           + 30 * least(case when v_sv_target = 0 then 0 else v_sv_saved / v_sv_target end, 1)
           + 20 * greatest(least(case when v_cur_in = 0 then 0 else 1 - v_cur_out / v_cur_in end, 1), 0);

  return query select
    v_income, v_em_min, v_income * 6, v_income * v_mult,
    v_em_saved, v_sv_target, v_sv_saved,
    case when v_em_saved < v_em_min then 'dana_darurat'
         when v_sv_saved < v_sv_target then 'tabungan'
         else 'investasi' end,
    round(v_score)::int;
end $$;
```

### 8.7 Row Level Security

```sql
-- Tabel milik pengguna
do $$
declare t text;
begin
  foreach t in array array['sources','transactions','budgets','notifications','savings_goals','savings_contributions']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "%1$s_owner" on public.%1$I for all to authenticated
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Profil
alter table public.profiles enable row level security;
create policy profiles_owner on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Kategori: baca saja untuk semua pengguna login
alter table public.categories enable row level security;
create policy categories_read on public.categories for select to authenticated using (true);

-- Realtime untuk notifikasi
alter publication supabase_realtime add table public.notifications;
```

## 9. Seed Database (`supabase/seed.sql`)

Jalankan dengan `supabase db reset` (lokal). Akun demo: **demo@keuanganku.test / Demo12345!**

```sql
-- 1) Kategori tetap
insert into public.categories (name, type, sort_order) values
  ('Penghasilan Tambahan',     'income', 1),
  ('Uang Saku dari Orangtua', 'income', 2),
  ('Kebutuhan Pribadi', 'expense', 1),
  ('Makan Minum',       'expense', 2),
  ('Kesehatan',         'expense', 3),
  ('Transportasi',      'expense', 4),
  ('Lain-lain',         'expense', 5)
on conflict (type, name) do nothing;

-- 2) Pengguna demo (trigger handle_new_user otomatis membuat profil, 2 sumber dana, 2 target)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
) values (
  '00000000-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111',
  'authenticated', 'authenticated', 'demo@keuanganku.test',
  crypt('Demo12345!', gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{"full_name":"Demo Mahasiswa"}',
  now(), now(), '', '', '', ''
);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (
  gen_random_uuid(), '11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111',
  jsonb_build_object('sub', '11111111-1111-1111-1111-111111111111', 'email', 'demo@keuanganku.test'),
  'email', now(), now(), now()
);

-- 3) Saldo awal sumber dana
update public.sources set initial_balance = 200000
  where user_id = '11111111-1111-1111-1111-111111111111' and name = 'Dompet';
update public.sources set initial_balance = 1500000
  where user_id = '11111111-1111-1111-1111-111111111111' and name = 'Rekening Bank';

-- 4) Target tabungan (nominal contoh, dihitung dari pemasukan rata-rata Rp 2.500.000)
update public.savings_goals set target_amount = 7500000   -- 3x pemasukan
  where user_id = '11111111-1111-1111-1111-111111111111' and type = 'dana_darurat';
update public.savings_goals set target_amount = 60000000  -- 24x pemasukan
  where user_id = '11111111-1111-1111-1111-111111111111' and type = 'tabungan';

-- 5) Anggaran bulan ini
insert into public.budgets (user_id, category_id, month, amount_limit)
select '11111111-1111-1111-1111-111111111111', c.id, date_trunc('month', now())::date, v.lim
from (values ('Makan Minum', 1000000), ('Transportasi', 400000)) as v(name, lim)
join public.categories c on c.name = v.name and c.type = 'expense';

insert into public.budgets (user_id, category_id, month, amount_limit)
values ('11111111-1111-1111-1111-111111111111', null, date_trunc('month', now())::date, 2500000);

-- 6) Transaksi: pemasukan 6 bulan terakhir (untuk grafik arus kas)
insert into public.transactions (user_id, source_id, category_id, type, amount, note, transaction_at)
select u.id, s.id, c.id, 'income', 2000000, 'Uang saku bulanan',
       date_trunc('month', now()) - (g || ' months')::interval + interval '1 day 8 hours'
from (select '11111111-1111-1111-1111-111111111111'::uuid as id) u
join public.sources s on s.user_id = u.id and s.name = 'Rekening Bank'
join public.categories c on c.name = 'Uang Saku dari Orangtua' and c.type = 'income'
cross join generate_series(0, 5) g;

insert into public.transactions (user_id, source_id, category_id, type, amount, note, transaction_at)
select u.id, s.id, c.id, 'income', 500000 + g * 50000, 'Freelance desain',
       date_trunc('month', now()) - (g || ' months')::interval + interval '10 days 14 hours 30 minutes'
from (select '11111111-1111-1111-1111-111111111111'::uuid as id) u
join public.sources s on s.user_id = u.id and s.name = 'Rekening Bank'
join public.categories c on c.name = 'Penghasilan Tambahan' and c.type = 'income'
cross join generate_series(0, 5) g;

-- 7) Pengeluaran bulan lalu (pembanding)
insert into public.transactions (user_id, source_id, category_id, type, amount, note, transaction_at)
select '11111111-1111-1111-1111-111111111111', s.id, c.id, 'expense', v.amt, v.note,
       date_trunc('month', now()) - interval '1 month' + v.at
from (values
  ('Makan Minum',       650000, 'Makan harian',        interval '5 days 12 hours'),
  ('Transportasi',      250000, 'Bensin & parkir',     interval '8 days 7 hours 45 minutes'),
  ('Kebutuhan Pribadi', 300000, 'Skincare & sabun',    interval '12 days 16 hours'),
  ('Kesehatan',         120000, 'Vitamin',             interval '18 days 10 hours'),
  ('Lain-lain',         200000, 'Nonton & jajan',      interval '22 days 19 hours')
) as v(cat, amt, note, at)
join public.sources s on s.user_id = '11111111-1111-1111-1111-111111111111' and s.name = 'Dompet'
join public.categories c on c.name = v.cat and c.type = 'expense';

-- 8) Pengeluaran bulan ini (memicu notifikasi 50% & 80% pada anggaran Makan Minum)
insert into public.transactions (user_id, source_id, category_id, type, amount, note, transaction_at)
select '11111111-1111-1111-1111-111111111111', s.id, c.id, 'expense', v.amt, v.note,
       date_trunc('month', now()) + v.at
from (values
  ('Makan Minum',       180000, 'Makan siang kantin',   interval '1 day 12 hours 15 minutes'),
  ('Makan Minum',       220000, 'Belanja bahan makanan',interval '3 days 17 hours'),
  ('Makan Minum',       150000, 'Makan malam bareng',   interval '6 days 19 hours 30 minutes'),
  ('Makan Minum',       260000, 'Makan & kopi',         interval '9 days 13 hours'),
  ('Transportasi',      150000, 'Bensin',               interval '2 days 7 hours 30 minutes'),
  ('Transportasi',       90000, 'Ojek online',          interval '7 days 21 hours'),
  ('Kebutuhan Pribadi', 175000, 'Sampo & perlengkapan', interval '4 days 15 hours'),
  ('Kesehatan',          85000, 'Obat flu',             interval '5 days 9 hours 10 minutes'),
  ('Lain-lain',         120000, 'Langganan & jajan',    interval '8 days 20 hours')
) as v(cat, amt, note, at)
join public.sources s on s.user_id = '11111111-1111-1111-1111-111111111111' and s.name = 'Dompet'
join public.categories c on c.name = v.cat and c.type = 'expense';

-- 9) Pemasukan bulan ini sudah tercakup pada langkah 6 (g = 0)

-- 10) Setoran awal ke target tabungan
insert into public.savings_contributions (user_id, goal_id, source_id, amount, note, contributed_at)
select '11111111-1111-1111-1111-111111111111', g.id, s.id, v.amt, v.note, now() - v.ago
from (values
  ('dana_darurat', 500000, 'Setoran awal',  interval '60 days'),
  ('dana_darurat', 300000, 'Setoran bulan lalu', interval '25 days'),
  ('tabungan',     200000, 'Setoran awal',  interval '20 days')
) as v(gt, amt, note, ago)
join public.savings_goals g on g.user_id = '11111111-1111-1111-1111-111111111111' and g.type = v.gt::goal_type
join public.sources s on s.user_id = g.user_id and s.name = 'Rekening Bank';
```

**Hasil seed yang diharapkan:** pengeluaran Makan Minum bulan ini Rp 810.000,- dari anggaran Rp 1.000.000,- (81%), sehingga notifikasi 50% dan 80% muncul otomatis lewat trigger. Pengeluaran total bulan ini Rp 1.430.000,- dari anggaran Rp 2.500.000,- (57%), sehingga notifikasi 50% juga muncul.

## 10. Alur Kerja Setup

1. `npx create-next-app@latest keuanganku --ts --tailwind --app`
2. `npm i @supabase/supabase-js @supabase/ssr recharts date-fns zod react-hook-form`
3. `npx supabase init` lalu `npx supabase start`
4. Salin skema ke `supabase/migrations/0001_init.sql` dan seed ke `supabase/seed.sql`
5. `npx supabase db reset` (menjalankan migrasi + seed)
6. Isi `.env.local`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
7. Jalankan `npm run dev`, login dengan akun demo.

Untuk Supabase cloud: jalankan migrasi lewat SQL Editor; akun demo dibuat lewat dashboard Auth, lalu seed kategori dan data dengan `user_id` miliknya.

## 11. Kriteria Penerimaan (MVP)

- Pengguna dapat daftar, login, dan data antar-pengguna terisolasi (diuji dengan 2 akun).
- Semua nominal tampil `Rp 9.000.000,-`; semua tanggal tampil `dd/mm/yyyy HH:mm`.
- Menambah pengeluaran yang membuat total kategori melewati 50%, 80%, 100%, dan >100% masing-masing memunculkan tepat satu notifikasi, tanpa refresh halaman.
- Mengedit sumber dana mengubah saldo di ringkasan.
- Bar chart menampilkan 12 bulan; pie chart menampilkan persentase yang berjumlah 100%.
- Health score berubah setelah setoran ke dana darurat/tabungan.
- Dashboard menampilkan 10 transaksi terakhir gabungan pemasukan dan pengeluaran.

## 12. Tahapan Pengerjaan

| Fase | Isi |
| --- | --- |
| 1 | Setup proyek, skema, RLS, seed, autentikasi |
| 2 | Sumber dana, pemasukan, pengeluaran, format rupiah & tanggal |
| 3 | Anggaran, trigger alert, lonceng notifikasi real-time |
| 4 | Target tabungan, ringkasan, health score |
| 5 | Bar chart, pie chart, polesan UI & pengujian |

## 13. Risiko & Catatan

- Notifikasi yang sudah terkirim tidak dihapus bila transaksi dihapus/diubah turun; pengecekan hanya menambah notifikasi baru.
- Saldo dihitung dari transaksi (bukan disimpan) agar selalu konsisten; bila data sangat besar, pertimbangkan materialized view.
- Seed `auth.users` hanya untuk lingkungan lokal/dev; jangan dipakai di produksi.
- Pengali dana darurat (3–6×) dapat diubah pengguna; skor memakai batas minimal 3× agar tidak terlalu keras.

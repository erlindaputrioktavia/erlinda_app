-- ============================================================
-- KeuanganKu — Inisialisasi Skema Database (Supabase Cloud)
-- Jalankan seluruh file ini di SQL Editor Supabase Dashboard.
-- ============================================================

create extension if not exists pgcrypto;

-- ENUM (Postgres tidak mendukung IF NOT EXISTS pada CREATE TYPE → pakai guard)
do $$
begin
  if not exists (
    select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'tx_type' and n.nspname = 'public'
  ) then create type tx_type as enum ('income', 'expense'); end if;

  if not exists (
    select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'source_type' and n.nspname = 'public'
  ) then create type source_type as enum ('dompet', 'rekening', 'e-wallet', 'lainnya'); end if;

  if not exists (
    select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'goal_type' and n.nspname = 'public'
  ) then create type goal_type as enum ('dana_darurat', 'tabungan', 'lainnya'); end if;

  if not exists (
    select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'alert_level' and n.nspname = 'public'
  ) then create type alert_level as enum ('info', 'warning', 'danger'); end if;
end $$;

-- PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  emergency_months smallint not null default 6 check (emergency_months between 3 and 6),
  created_at timestamptz not null default now()
);

-- SOURCES
create table if not exists public.sources (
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
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type tx_type not null,
  sort_order smallint not null default 0,
  unique (type, name)
);

-- TRANSACTIONS
create table if not exists public.transactions (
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
create index if not exists idx_tx_user_time on public.transactions (user_id, transaction_at desc);
create index if not exists idx_tx_user_type_time on public.transactions (user_id, type, transaction_at desc);
create index if not exists idx_tx_source on public.transactions (source_id);

-- BUDGETS (category_id null = anggaran total)
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category_id uuid references public.categories(id),
  month date not null check (month = date_trunc('month', month)::date),
  amount_limit numeric(15,0) not null check (amount_limit > 0),
  created_at timestamptz not null default now()
);
create unique index if not exists uq_budget on public.budgets (user_id, month, coalesce(category_id, '00000000-0000-0000-0000-000000000000'));

-- NOTIFICATIONS
create table if not exists public.notifications (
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
create index if not exists idx_notif_user on public.notifications (user_id, is_read, created_at desc);

-- SAVINGS GOALS
create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  type goal_type not null default 'lainnya',
  target_amount numeric(15,0) not null check (target_amount > 0),
  deadline date,
  created_at timestamptz not null default now()
);

-- SAVINGS CONTRIBUTIONS (amount negatif = penarikan)
create table if not exists public.savings_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  goal_id uuid not null references public.savings_goals(id) on delete cascade,
  source_id uuid not null references public.sources(id) on delete restrict,
  amount numeric(15,0) not null check (amount <> 0),
  note text,
  contributed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists idx_contrib_goal on public.savings_contributions (goal_id);

-- ============================================================
-- 8.4 Auth Trigger: Buat Profil Otomatis
-- ============================================================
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

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- 8.5 Smart Spending Alert (Trigger)
-- ============================================================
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

drop trigger if exists tx_budget_check on public.transactions;
create trigger tx_budget_check
  after insert or update of amount, category_id, transaction_at, type on public.transactions
  for each row execute function public.trg_tx_budget_check();

-- dipanggil klien setelah anggaran dibuat/diubah (FR-6.5)
create or replace function public.check_budget_alerts_for_budget(p_budget uuid)
returns void language plpgsql security definer set search_path = public as $$
declare b budgets;
begin
  select * into b from budgets where id = p_budget and user_id = auth.uid();
  if found then perform run_budget_check(b.user_id, b.month); end if;
end $$;

-- ============================================================
-- 8.6 View & Fungsi Analisis
-- ============================================================

-- Saldo tiap sumber dana (FR-2.3)
create or replace view public.v_source_balances with (security_invoker = true) as
select s.id, s.user_id, s.name, s.type, s.is_active,
  s.initial_balance
  + coalesce((select sum(amount) from transactions t where t.source_id = s.id and t.type = 'income'), 0)
  - coalesce((select sum(amount) from transactions t where t.source_id = s.id and t.type = 'expense'), 0)
  - coalesce((select sum(amount) from savings_contributions c where c.source_id = s.id), 0) as balance
from sources s;

-- Arus kas bulanan dalam satu tahun (FR-8.7)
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

-- Distribusi pengeluaran per kategori (untuk pie chart, FR-8.8)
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

-- Financial health score (FR-8)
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

-- ============================================================
-- 8.7 Row Level Security
-- ============================================================

-- Tabel milik pengguna
do $$
declare t text;
begin
  foreach t in array array['sources','transactions','budgets','notifications','savings_goals','savings_contributions']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "%1$s_owner" on public.%1$I', t);
    execute format('create policy "%1$s_owner" on public.%1$I for all to authenticated
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Profil
alter table public.profiles enable row level security;
drop policy if exists profiles_owner on public.profiles;
create policy profiles_owner on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Kategori: baca saja untuk semua pengguna login
alter table public.categories enable row level security;
drop policy if exists categories_read on public.categories;
create policy categories_read on public.categories for select to authenticated using (true);

-- Realtime untuk notifikasi (FR-6.4)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- ============================================================
-- KeuanganKu — Seed Data (Supabase Cloud maupun Lokal)
-- Jalankan SETELAH migration 0001_init.sql di SQL Editor.
--
-- Akun demo: demo@keuanganku.test / Demo12345!
-- Jika akun demo belum ada, seed akan mencoba membuatnya;
-- jika gagal (mis. email confirmation wajib), buat manual lewat
-- Authentication > Users > Add user, lalu jalankan ulang file ini.
-- ============================================================

-- 1) Kategori tetap (global)
insert into public.categories (name, type, sort_order) values
  ('Penghasilan Tambahan',     'income', 1),
  ('Uang Saku dari Orangtua',  'income', 2),
  ('Kebutuhan Pribadi',        'expense', 1),
  ('Makan Minum',              'expense', 2),
  ('Kesehatan',                'expense', 3),
  ('Transportasi',             'expense', 4),
  ('Lain-lain',                'expense', 5)
on conflict (type, name) do nothing;

-- 2) User demo + seluruh data contoh
do $$
declare
  v_user uuid;
  v_src_dompet uuid;
  v_src_rekening uuid;
begin
  -- 2a. Buat user demo bila belum ada (best-effort; aman untuk lokal & cloud dev)
  if not exists (select 1 from auth.users where lower(email) = 'demo@keuanganku.test') then
    begin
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
    exception when others then
      raise notice 'Gagal membuat user demo otomatis (%). Buat manual via Auth dashboard, lalu jalankan ulang seed.', sqlerrm;
    end;
  end if;

  select id into v_user from auth.users where lower(email) = 'demo@keuanganku.test';
  if v_user is null then
    raise notice 'User demo@keuanganku.test belum ada — seed data contoh dilewati.';
    return;
  end if;

  -- 2b. Pastikan profil, sumber dana, dan target tabungan ada (trigger mungkin belum jalan)
  insert into public.profiles (id, full_name, emergency_months)
  values (v_user, 'Demo Mahasiswa', 6)
  on conflict (id) do nothing;

  insert into public.sources (user_id, name, type) values
    (v_user, 'Dompet', 'dompet'),
    (v_user, 'Rekening Bank', 'rekening')
  on conflict (user_id, name) do nothing;

  insert into public.savings_goals (user_id, name, type, target_amount)
  select v_user, v.name, v.gt::goal_type, 1
  from (values
    ('Dana Darurat', 'dana_darurat'),
    ('Tabungan', 'tabungan')
  ) as v(name, gt)
  where not exists (
    select 1 from public.savings_goals g
    where g.user_id = v_user and g.type = v.gt::goal_type
  );

  select id into v_src_dompet from public.sources where user_id = v_user and name = 'Dompet';
  select id into v_src_rekening from public.sources where user_id = v_user and name = 'Rekening Bank';

  -- 2c. Saldo awal sumber dana
  update public.sources set initial_balance = 200000  where id = v_src_dompet;
  update public.sources set initial_balance = 1500000 where id = v_src_rekening;

  -- 2d. Target tabungan (nominal contoh, dihitung dari pemasukan rata-rata Rp 2.500.000)
  update public.savings_goals set target_amount = 7500000    -- 3x pemasukan
    where user_id = v_user and type = 'dana_darurat';
  update public.savings_goals set target_amount = 60000000   -- 24x pemasukan
    where user_id = v_user and type = 'tabungan';

  -- 2e. Hanya lanjut bila belum pernah ada transaksi (idempoten bila dijalankan ulang)
  if exists (select 1 from public.transactions where user_id = v_user) then
    raise notice 'Transaksi untuk user demo sudah ada — data contoh transaksi dilewati.';
  else
    -- Anggaran bulan ini
    insert into public.budgets (user_id, category_id, month, amount_limit)
    select v_user, c.id, date_trunc('month', now())::date, v.lim
    from (values ('Makan Minum', 1000000), ('Transportasi', 400000)) as v(name, lim)
    join public.categories c on c.name = v.name and c.type = 'expense'
    where not exists (
      select 1 from public.budgets b
      where b.user_id = v_user and b.month = date_trunc('month', now())::date
        and b.category_id = c.id
    );

    insert into public.budgets (user_id, category_id, month, amount_limit)
    values (v_user, null, date_trunc('month', now())::date, 2500000)
    on conflict do nothing;

    -- Pemasukan 6 bulan terakhir (untuk grafik arus kas & rata-rata pemasukan)
    insert into public.transactions (user_id, source_id, category_id, type, amount, note, transaction_at)
    select v_user, v_src_rekening, c.id, 'income', 2000000, 'Uang saku bulanan',
           date_trunc('month', now()) - (g || ' months')::interval + interval '1 day 8 hours'
    from public.categories c
    cross join generate_series(0, 5) g
    where c.name = 'Uang Saku dari Orangtua' and c.type = 'income';

    insert into public.transactions (user_id, source_id, category_id, type, amount, note, transaction_at)
    select v_user, v_src_rekening, c.id, 'income', 500000 + g * 50000, 'Freelance desain',
           date_trunc('month', now()) - (g || ' months')::interval + interval '10 days 14 hours 30 minutes'
    from public.categories c
    cross join generate_series(0, 5) g
    where c.name = 'Penghasilan Tambahan' and c.type = 'income';

    -- Pengeluaran bulan lalu (pembanding)
    insert into public.transactions (user_id, source_id, category_id, type, amount, note, transaction_at)
    select v_user, v_src_dompet, c.id, 'expense', v.amt, v.note,
           date_trunc('month', now()) - interval '1 month' + v.at
    from (values
      ('Makan Minum',       650000, 'Makan harian',        interval '5 days 12 hours'),
      ('Transportasi',      250000, 'Bensin & parkir',     interval '8 days 7 hours 45 minutes'),
      ('Kebutuhan Pribadi', 300000, 'Skincare & sabun',    interval '12 days 16 hours'),
      ('Kesehatan',         120000, 'Vitamin',             interval '18 days 10 hours'),
      ('Lain-lain',         200000, 'Nonton & jajan',      interval '22 days 19 hours')
    ) as v(cat, amt, note, at)
    join public.categories c on c.name = v.cat and c.type = 'expense';

    -- Pengeluaran bulan ini (memicu notifikasi 50% & 80% pada anggaran Makan Minum)
    insert into public.transactions (user_id, source_id, category_id, type, amount, note, transaction_at)
    select v_user, v_src_dompet, c.id, 'expense', v.amt, v.note,
           date_trunc('month', now()) + v.at
    from (values
      ('Makan Minum',       180000, 'Makan siang kantin',    interval '1 day 12 hours 15 minutes'),
      ('Makan Minum',       220000, 'Belanja bahan makanan', interval '3 days 17 hours'),
      ('Makan Minum',       150000, 'Makan malam bareng',    interval '6 days 19 hours 30 minutes'),
      ('Makan Minum',       260000, 'Makan & kopi',          interval '9 days 13 hours'),
      ('Transportasi',      150000, 'Bensin',                interval '2 days 7 hours 30 minutes'),
      ('Transportasi',       90000, 'Ojek online',           interval '7 days 21 hours'),
      ('Kebutuhan Pribadi', 175000, 'Sampo & perlengkapan',  interval '4 days 15 hours'),
      ('Kesehatan',          85000, 'Obat flu',              interval '5 days 9 hours 10 minutes'),
      ('Lain-lain',         120000, 'Langganan & jajan',     interval '8 days 20 hours')
    ) as v(cat, amt, note, at)
    join public.categories c on c.name = v.cat and c.type = 'expense';

    -- Setoran awal ke target tabungan
    insert into public.savings_contributions (user_id, goal_id, source_id, amount, note, contributed_at)
    select v_user, g.id, v_src_rekening, v.amt, v.note, now() - v.ago
    from (values
      ('dana_darurat', 500000,    'Setoran awal',        interval '60 days'),
      ('dana_darurat', 300000,    'Setoran bulan lalu',  interval '25 days'),
      ('tabungan',     200000,    'Setoran awal',        interval '20 days')
    ) as v(gt, amt, note, ago)
    join public.savings_goals g on g.user_id = v_user and g.type = v.gt::goal_type;
  end if;

  raise notice 'Seed selesai untuk user %', v_user;
end $$;

-- Hasil yang diharapkan:
--   Pengeluaran Makan Minum bulan ini Rp 810.000 dari anggaran Rp 1.000.000 (81%)
--     -> notifikasi 50% dan 80% muncul otomatis lewat trigger.
--   Pengeluaran total bulan ini Rp 1.430.000 dari anggaran Rp 2.500.000 (57%)
--     -> notifikasi 50% muncul.

-- ============================================================
-- APLIKASIKU.ND — sql/notifikasi-ringkasan.sql (v1.10, GRANT v1.11.1)
-- ============================================================
-- NOTIFIKASI DASHBOARD + RINGKASAN BULANAN OTOMATIS.
--
-- Yang dibuat berkas ini:
--   1. Tabel  public.notifications        — pusat notifikasi admin
--      (lonceng di bilah atas dashboard). Baris baru dibuat oleh
--      TRIGGER di bawah SETIAP inquiry baru masuk / prospek berubah
--      menjadi Deal — berjalan DI SERVER sehingga tetap tercatat
--      meski dashboard sedang ditutup.
--   2. Tabel  public.monthly_summaries    — snapshot ringkasan
--      bulanan (dihitung klien saat panel admin dibuka, disimpan
--      satu baris per periode YYYY-MM, unik).
--   3. RLS: kedua tabel HANYA untuk admin (public.is_admin()).
--      Pengunjung anon tidak bisa membaca/menyuntik notifikasi.
--   4. Realtime: kedua tabel digabung ke publication
--      supabase_realtime agar lonceng & badge diperbarui TANPA
--      memuat ulang halaman (menghormati RLS — hanya admin yang
--      menerima event).
--   5. Trigger apknd_notify_inquiry pada inquiries.
--   6. GRANT eksplisit untuk peran anon/authenticated/service_role
--      + pemilik tabel dipulihkan ke postgres — mencegah error
--      "permission denied for table monthly_summaries/notifications"
--      bila SQL dijalankan lewat sesi peran supabase_admin
--      (lihat juga sql/perbaikan-ringkasan.sql bila error itu
--      muncul pada database yang sudah berjalan).
--
-- CARA PAKAI:
--   Supabase Dashboard -> SQL Editor -> tempel SELURUH isi berkas
--   ini -> Run. AMAN DIJALANKAN ULANG (idempoten).
-- ============================================================

-- ============================================================
-- 1. TABEL NOTIFIKASI
-- ============================================================
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  type       text not null default 'sistem',   -- inquiry | deal | ringkasan | sistem
  title      text not null,
  message    text not null default '',
  link       text not null default '',         -- rute dashboard, cth '#/prospek'
  icon       text not null default 'fa-solid fa-bell',
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;

drop policy if exists "Admin membaca notifikasi" on public.notifications;
create policy "Admin membaca notifikasi"
  on public.notifications for select
  using (public.is_admin());

drop policy if exists "Admin mengubah notifikasi" on public.notifications;
create policy "Admin mengubah notifikasi"
  on public.notifications for update
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin menghapus notifikasi" on public.notifications;
create policy "Admin menghapus notifikasi"
  on public.notifications for delete
  using (public.is_admin());

-- TIDAK ADA policy insert untuk pengunjung anon: tidak boleh ada
-- yang menyuntik notifikasi palsu lewat REST. Penyuntikan sah hanya
-- lewat trigger di bagian 3 (berjalan sebagai pemilik fungsi —
-- security definer) atau admin berikut ini (dipakai generator
-- ringkasan bulanan di dashboard):
drop policy if exists "Admin menambah notifikasi" on public.notifications;
create policy "Admin menambah notifikasi"
  on public.notifications for insert
  with check (public.is_admin());

-- ============================================================
-- 2. TABEL RINGKASAN BULANAN
-- ============================================================
create table if not exists public.monthly_summaries (
  id                uuid primary key default gen_random_uuid(),
  period            text not null unique,       -- 'YYYY-MM'
  inquiries_total   integer not null default 0, -- prospek masuk bulan itu
  inquiries_deal    integer not null default 0, -- yang kini berstatus Deal
  follow_ups_total  integer not null default 0, -- catatan follow-up bulan itu
  apps_added        integer not null default 0, -- aplikasi baru bulan itu
  apps_updated      integer not null default 0, -- aplikasi diedit bulan itu
  conversion_rate   numeric(5,2) not null default 0, -- persen Deal/Prospek
  top_need          text not null default '',   -- jenis kebutuhan terbanyak
  detail            jsonb not null default '{}'::jsonb, -- komposisi status, top apps
  generated_at      timestamptz not null default now(),
  created_at        timestamptz not null default now()
);

alter table public.monthly_summaries enable row level security;

drop policy if exists "Admin membaca ringkasan" on public.monthly_summaries;
create policy "Admin membaca ringkasan"
  on public.monthly_summaries for select
  using (public.is_admin());

drop policy if exists "Admin mengelola ringkasan" on public.monthly_summaries;
create policy "Admin mengelola ringkasan"
  on public.monthly_summaries for all
  using (public.is_admin()) with check (public.is_admin());

-- ============================================================
-- 2b. GRANT HAK AKSES + PEMILIK TABEL (v1.11.1)
-- ============================================================
-- RLS menyaring BARIS; tanpa GRANT pada tabel, peran aplikasi
-- ditolak SEBELUM RLS bekerja ("permission denied for table ...").
-- Supabase hanya memasang hak akses otomatis untuk tabel yang dibuat
-- peran postgres, jadi dipasang eksplisit di sini supaya selalu aman.
do $$
begin
  alter table public.notifications     owner to postgres;
  alter table public.monthly_summaries owner to postgres;
  grant usage on schema public to anon, authenticated, service_role;
  grant select, insert, update, delete
    on public.notifications to anon, authenticated, service_role;
  grant select, insert, update, delete
    on public.monthly_summaries to anon, authenticated, service_role;
  alter default privileges for role postgres in schema public
    grant all on tables to anon, authenticated, service_role;
  raise notice 'OK: GRANT 2 tabel terpasang + pemilik postgres';
exception when others then
  raise notice 'GAGAL GRANT: % — jalankan sql/perbaikan-ringkasan.sql', sqlerrm;
end $$;

-- ============================================================
-- 3. TRIGGER NOTIFIKASI INQUIRY (dijalankan di server)
-- ============================================================
-- INSERT inquiries      -> notifikasi "Permintaan konsultasi baru"
-- UPDATE status -> Deal -> notifikasi "Prospek Deal!"
-- security definer agar boleh menulis ke notifications walau
-- pemicunya adalah insert anon dari formulir kontak publik.
create or replace function public.apknd_notify_inquiry()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'INSERT') then
    insert into public.notifications (type, title, message, link, icon)
    values (
      'inquiry',
      'Permintaan konsultasi baru',
      coalesce(new.full_name, 'Pemohon') ||
        coalesce(' — ' || nullif(new.inquiry_type, ''), ''),
      '#/prospek',
      'fa-solid fa-user-tie'
    );
  elsif (tg_op = 'UPDATE' and new.status = 'Deal' and coalesce(old.status, '') <> 'Deal') then
    insert into public.notifications (type, title, message, link, icon)
    values (
      'deal',
      'Prospek Deal!',
      coalesce(new.full_name, 'Pemohon') || ' resmi menjadi klien' ||
        coalesce(' — ' || nullif(new.inquiry_type, ''), ''),
      '#/prospek',
      'fa-solid fa-handshake'
    );
  end if;
  return new;
end;
$$;

-- Fungsi internal: tolak pemanggilan langsung oleh klien anon
revoke execute on function public.apknd_notify_inquiry() from public;
revoke execute on function public.apknd_notify_inquiry() from anon;

drop trigger if exists trg_apknd_notify_inquiry on public.inquiries;
create trigger trg_apknd_notify_inquiry
  after insert or update of status
  on public.inquiries
  for each row execute function public.apknd_notify_inquiry();

-- ============================================================
-- 4. REALTIME — gabungkan ke publication supabase_realtime
-- ============================================================
do $$
declare
  t text;
  tabel text[] := array[
    'public.notifications',
    'public.monthly_summaries'
  ];
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array tabel loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = split_part(t, '.', 1)
        and tablename  = split_part(t, '.', 2)
    ) then
      execute format('alter publication supabase_realtime add table %s', t);
      raise notice 'Ditambahkan ke realtime: %', t;
    else
      raise notice 'Sudah terdaftar: %', t;
    end if;
  end loop;
end $$;

-- Identitas replikasi penuh agar event UPDATE mengirim baris lama
alter table public.notifications     replica identity full;
alter table public.monthly_summaries replica identity full;

-- ============================================================
-- 5. VERIFIKASI — jalankan terpisah bila ingin memastikan:
-- ============================================================
-- select tablename from pg_publication_tables
--  where pubname = 'supabase_realtime' and tablename in
--        ('notifications','monthly_summaries');
--   -> harus memuat 2 tabel.
--
-- Uji trigger (menghasilkan 1 notifikasi; hapus lagi setelahnya):
--   insert into public.inquiries (full_name, inquiry_type, description)
--   values ('Uji Trigger', 'Konsultasi', 'uji notifikasi v1.10');
--   select type, title, message from public.notifications order by created_at desc limit 1;
--
-- ROLLBACK (menonaktifkan fitur):
--   drop trigger if exists trg_apknd_notify_inquiry on public.inquiries;
--   drop function if exists public.apknd_notify_inquiry();
--   alter publication supabase_realtime drop table public.notifications;
--   alter publication supabase_realtime drop table public.monthly_summaries;
--   drop table if exists public.monthly_summaries;
--   drop table if exists public.notifications;

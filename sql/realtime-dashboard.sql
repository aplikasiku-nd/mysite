-- ============================================================
-- APLIKASIKU.ND — sql/realtime-dashboard.sql (v1.9)
-- ============================================================
-- Mengaktifkan SUPABASE REALTIME untuk grafik statistik dashboard
-- admin: setiap INSERT/UPDATE/DELETE pada tabel di bawah langsung
-- menyegarkan kartu statistik + 4 grafik tanpa memuat ulang halaman.
--
-- LATAR BELAKANG:
-- Postgres Changes (postgres_changes) HANYA mengirim event untuk
-- tabel yang tercantum di publication supabase_realtime. Secara
-- bawaan TIDAK ADA tabel yang tergabung, sehingga berlangganan dari
-- klien tanpa menjalankan berkas ini tidak menghasilkan apa pun
-- (dashboard tetap berjalan — hanya memakai polling 60 detik).
--
-- KEAMANAN:
-- Event menghormati Row Level Security (RLS). Baris inquiries /
-- follow_ups hanya terkirim ke klien yang login sebagai admin
-- (policy "Admin membaca prospek" dst. pada supabase-schema.sql).
-- Pengunjung biasa (anon) tidak menerima event data sensitif.
--
-- CARA PAKAI:
-- Supabase Dashboard -> SQL Editor -> tempel SELURUH isi berkas ini
-- -> Run. AMAN DIJALANKAN ULANG (idempoten).
-- ============================================================

-- 1. Gabungkan tabel yang menggerakkan dashboard & konten publik
do $$
declare
  t text;
  tabel text[] := array[
    'public.inquiries',
    'public.applications',
    'public.categories',
    'public.testimonials',
    'public.faqs',
    'public.posts'
  ];
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array tabel loop
    -- tambahkan hanya bila belum menjadi anggota (hindari error duplikat)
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

-- 2. (Disarankan) replikasi identitas penuh agar event UPDATE/DELETE
--    mengirim baris LAMA juga (old_record) — dipakai Supabase Studio
--    dan memudahkan audit. Aman untuk tabel kecil- menengah.
alter table public.inquiries    replica identity full;
alter table public.applications replica identity full;
alter table public.categories   replica identity full;

-- ============================================================
-- 3. VERIFIKASI — jalankan secara terpisah bila ingin memastikan:
-- ============================================================
-- select schemaname, tablename
--   from pg_publication_tables
--  where pubname = 'supabase_realtime'
--  order by tablename;
-- Harap memuat 6 tabel di atas. Lalu buka admin.html -> Dashboard:
-- penanda hijau "Realtime aktif" berarti berlangganan berhasil;
-- tambahkan satu inquiry dari halaman kontak dan lihat grafik
-- berganti tanpa memuat ulang halaman.
--
-- ROLLBACK (menonaktifkan kembali):
-- alter publication supabase_realtime drop table public.inquiries;
-- alter publication supabase_realtime drop table public.applications;
-- alter publication supabase_realtime drop table public.categories;
-- alter publication supabase_realtime drop table public.testimonials;
-- alter publication supabase_realtime drop table public.faqs;
-- alter publication supabase_realtime drop table public.posts;

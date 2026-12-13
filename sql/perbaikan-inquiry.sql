-- ============================================================
-- APLIKASIKU.ND — sql/perbaikan-inquiry.sql (v1.6) — SEGERA
-- ------------------------------------------------------------
-- GEJALA (ditemukan saat pengujian v1.6, 2026-12-13):
--   Formulir kontak gagal kirim dengan toast "Gagal mengirim:
--   new row violates row-level security policy for table
--   "inquiries"" — baik di produksi (jalur v1.5) maupun jalur
--   cadangan v1.6. Insert anon MINIMAL yang memenuhi semua syarat
--   skema pun ditolak (HTTP 401, kode 42501).
--
-- PENYEBAB: policy INSERT untuk peran anon pada tabel `inquiries`
-- di database produksi hilang atau tidak mencakup peran anon
-- (kemungkinan sisa dari penyesuaian policy sebelumnya).
-- Akibatnya PENGUNJUNG SUNGGUHAN tidak bisa mengirim permintaan.
--
-- CARA PAKAI: Supabase Dashboard -> SQL Editor -> jalankan SEMUA.
-- AMAN DIULANG (drop policy if exists). Tidak menyentuh data.
-- ============================================================

-- BAGIAN 0) DIAGNOSTIK — lihat policy `inquiries` yang ada saat ini.
-- Catat hasilnya sebelum lanjut (untuk tahu apa yang sebelumnya
-- terpasang). Jika bagian ini tidak menampilkan policy INSERT,
-- itulah penyebabnya.
select policyname, cmd, roles, with_check
from pg_policies
where schemaname = 'public' and tablename = 'inquiries'
order by policyname;

-- BAGIAN 1) PERBAIKAN — pasang ulang policy INSERT publik persis
-- seperti sql/supabase-schema.sql, kali ini EKSPLISIT mencakup
-- peran anon + authenticated (agar tidak bisa hilang lagi karena
-- salah peran).
drop policy if exists "Publik dapat mengirim permintaan" on public.inquiries;
create policy "Publik dapat mengirim permintaan" on public.inquiries
  for insert to anon, authenticated
  with check (
    char_length(coalesce(full_name,'')) between 2 and 120
    and char_length(coalesce(whatsapp,'')) between 8 and 20
    and position('@' in coalesce(email,'')) > 1
    and char_length(coalesce(description,'')) >= 5
  );

-- BAGIAN 2) VERIFIKASI 1 — policy terpasang dan mencakup anon?
select policyname, cmd, roles
from pg_policies
where schemaname = 'public' and tablename = 'inquiries'
order by policyname;

-- BAGIAN 3) VERIFIKASI 2 (ujung-ke-ujung, dari sisi pengunjung):
--   Buka https://aplikasikund.com/kontak (atau localhost saat uji),
--   isi formulir, centang persetujuan, kirim.
--   HARAPAN: toast hijau "Permintaan terkirim" dan baris baru muncul
--   di Dashboard Admin > Prospek. Hapus baris uji dari sana.
--
--   CATATAN: setelah Edge Function `inquiry-notify` di-deploy,
--   pengiriman lewat jalur utama memakai service role (tidak tercampur
--   policy ini); policy ini menjaga jalur cadangan tetap hidup.

-- BAGIAN 4) OPSIONAL SETELAH SEMUA SEHAT:
--   Jika Edge Function sudah terbukti (email masuk + baris muncul di
--   Admin > Prospek), jalankan sql/opsional-kunci-inquiry.sql untuk
--   menutup jalur anon ini dan menjadikan Edge Function satu-satunya
--   pintu masuk inquiry.

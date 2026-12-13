-- ============================================================
-- APLIKASIKU.ND — retensi-data.sql (standar BCP-001 & PDP-001)
-- ------------------------------------------------------------
-- Sesuai Kebijakan Privasi: data permintaan kontak (inquiries)
-- disimpan maksimal 24 bulan sejak komunikasi terakhir, kecuali
-- pemilik data menjadi klien.
--
-- CARA PAKAI (pilih satu):
-- A. Supabase Dashboard > SQL Editor > tempel seluruh isi file >
--    Run. Setiap langkah melaporkan OK / GAGAL.
-- B. Otomatis bulan-an: jadwalkan dari komputer Anda (cron) atau
--    jalankan manual tiap bulan setelah backup:
--      psql "$DATABASE_URL" -f sql/retensi-data.sql
--
-- AMAN DIULANG: menjalankan dua kali tidak menimbulkan efek samping.
-- ============================================================

-- 1. Lihat dulu berapa data yang akan terdampak (tidak menghapus apa pun)
SELECT count(*) AS akan_dihapus
FROM inquiries
WHERE status IS DISTINCT FROM 'menjadi_klien'
  AND (updated_at < now() - interval '24 months'
       OR (updated_at IS NULL AND created_at < now() - interval '24 months'));

-- 2. Eksekusi penghapusan (jalankan hanya setelah backup bulanan selesai)
DELETE FROM inquiries
WHERE status IS DISTINCT FROM 'menjadi_klien'
  AND (updated_at < now() - interval '24 months'
       OR (updated_at IS NULL AND created_at < now() - interval '24 months'));

-- 3. Laporan sisa (verifikasi)
SELECT status, count(*) AS sisa
FROM inquiries
GROUP BY status
ORDER BY sisa DESC;

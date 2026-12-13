-- ============================================================
-- APLIKASIKU.ND — sql/opsional-kunci-inquiry.sql (v1.6, OPSIONAL)
-- ------------------------------------------------------------
-- Tujuan: menutup jalur insert ANON langsung ke tabel `inquiries`
-- sehingga SATU-SATUNYA pintu masuk inquiry adalah Edge Function
-- `inquiry-notify` (mode submit) yang memverifikasi token Turnstile
-- di server sebelum menyimpan dengan service role.
--
-- KAPAN DIJALANKAN? HANYA setelah semua ini benar-benar terbukti:
--   1. `supabase functions deploy inquiry-notify --no-verify-jwt` sukses.
--   2. Formulir kontak terkirim + baris muncul di Admin > Prospek.
--   3. Email notifikasi masuk (webhook trigger aktif).
--
-- RISIKO: bila fungsi mati/dihapus, formulir kontak TIDAK BISA
-- menyimpan (toast "Gagal mengirim"). Jalankan ulang
-- sql/supabase-schema.sql bagian policy inquiries untuk membuka lagi.
--
-- AMAN DIULANG (drop policy if exists).
-- ============================================================

drop policy if exists "Publik dapat mengirim permintaan" on public.inquiries;

-- ============================================================
-- VERIFIKASI
-- ============================================================

-- a) Policy insert anon sudah tiada? (harus 0 baris)
select policyname, cmd
from pg_policies
where schemaname = 'public' and tablename = 'inquiries' and cmd = 'INSERT';

-- b) Uji: kirim formulir kontak di situs -> harus sukses (via fungsi);
--    permintaan REST anon langsung -> harus ditolak (RLS violation).

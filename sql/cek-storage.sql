-- ============================================================================
-- APLIKASIKU.ND — sql/cek-storage.sql
-- Pemeriksaan cepat: kenapa upload gambar di panel admin gagal?
--
-- CARA PAKAI: Supabase Dashboard -> SQL Editor -> New query ->
-- salin SELURUH isi file ini -> Run -> baca hasil tiap blok.
--
-- Semua perintah pada bagian 1-7 hanya MEMBACA (tidak mengubah apa pun).
-- Bagian "PERBAIKAN OPSIONAL" di bawah sengaja diberi tanda komentar;
-- lepaskan tanda -- pada baris yang dibutuhkan lalu Run lagi.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) BUCKET "media" — HARUS menghasilkan 1 baris dengan kolom public = true.
--    Kosong = bucket belum dibuat (ini penyebab error "Bucket not found").
-- ---------------------------------------------------------------------------
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'media';

-- ---------------------------------------------------------------------------
-- 2) KEBIJAKAN AKSES BUCKET — HARUS menampilkan 4 baris:
--    "Publik membaca media"      (SELECT)
--    "Admin mengunggah media"    (INSERT)  <- kalau baris ini tidak ada,
--    "Admin memperbarui media"   (UPDATE)     upload pasti gagal dengan
--    "Admin menghapus media"     (DELETE)     "row-level security policy"
-- ---------------------------------------------------------------------------
select policyname, cmd
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
order by policyname;

-- ---------------------------------------------------------------------------
-- 3) DAFTAR ADMIN TERDAFTAR — user yang dipakai login di panel admin
--    WAJIB muncul di daftar ini. Kalau kosong / email Anda tidak ada,
--    kebijakan storage (is_admin()) akan menolak setiap upload.
-- ---------------------------------------------------------------------------
select a.user_id, u.email, a.created_at
from public.admins a
left join auth.users u on u.id = a.user_id
order by a.created_at;

-- ---------------------------------------------------------------------------
-- 4) USER YANG SEDANG LOGIN DI BROWSER INI
--    Bandingkan hasilnya dengan daftar pada blok nomor 3 —
--    kedua user_id harus SAMA. NULL = belum login sama sekali.
-- ---------------------------------------------------------------------------
select auth.uid() as user_anda_saat_ini;

-- ---------------------------------------------------------------------------
-- 5) FILE YANG SUDAH PERNAH TERUNGGAH di bucket (10 terbaru)
-- ---------------------------------------------------------------------------
select name, created_at
from storage.objects
where bucket_id = 'media'
order by created_at desc
limit 10;

-- ---------------------------------------------------------------------------
-- 6) USER AUTH vs TABEL ADMINS — untuk masalah "tidak bisa login".
--    Setiap baris menampilkan email, apakah email sudah dikonfirmasi
--    (email_confirmed_at tidak boleh NULL), dan apakah sudah dicatat
--    di tabel admins (is_admin = true WAJIB untuk bisa login dashboard).
--    Kolom "di_tabel_admins = false" -> jalankan PERBAIKAN D di bawah.
--    Kolom "email_confirmed_at = NULL" -> jalankan PERBAIKAN E di bawah
--    (atau confirm user lewat Authentication > Users).
-- ---------------------------------------------------------------------------
select u.id, u.email, u.email_confirmed_at,
       (a.user_id is not null) as di_tabel_admins,
       u.created_at as user_dibuat
from auth.users u
left join public.admins a on a.user_id = u.id
order by u.created_at;

-- ---------------------------------------------------------------------------
-- 7) INVENTARIS KEBIJAKAN (RLS) PER TABEL — pemetaan singkat keadaan database.
--    Jumlah yang BENAR: categories=2, applications=2, inquiries=4,
--    follow_ups=1, testimonials=2, website_settings=2, faqs=2, posts=2,
--    admins=3. Ada tabel dengan jumlah lebih kecil / kosong = kebijakan
--    kurang — jalankan sql/perbaikan-policy.sql.
-- ---------------------------------------------------------------------------
select tablename, count(*) as jumlah_policy
from pg_policies
where schemaname = 'public'
group by tablename
order by tablename;

-- ============================================================================
-- PERBAIKAN OPSIONAL — jalankan HANYA bagian yang diperlukan.
-- Lepaskan tanda -- di depan baris, lalu Run.
-- ============================================================================

-- A. Bucket belum ada (blok 1 kosong)? Buat sekaligus pastikan publik:
-- insert into storage.buckets (id, name, public)
-- values ('media', 'media', true)
-- on conflict (id) do update set public = true;

-- B. Kebijakan belum lengkap (blok 2 kurang dari 4 baris)? Buat ulang:
-- drop policy if exists "Publik membaca media" on storage.objects;
-- drop policy if exists "Admin mengunggah media" on storage.objects;
-- drop policy if exists "Admin memperbarui media" on storage.objects;
-- drop policy if exists "Admin menghapus media" on storage.objects;
-- create policy "Publik membaca media" on storage.objects
--   for select using (bucket_id = 'media');
-- create policy "Admin mengunggah media" on storage.objects
--   for insert with check (bucket_id = 'media' and public.is_admin());
-- create policy "Admin memperbarui media" on storage.objects
--   for update using (bucket_id = 'media' and public.is_admin());
-- create policy "Admin menghapus media" on storage.objects
--   for delete using (bucket_id = 'media' and public.is_admin());

-- C. Akun Anda belum terdaftar sebagai admin (blok 3 tidak berisi email
--    Anda)? Ganti email di bawah, lalu jalankan:
-- insert into public.admins (user_id)
-- select id from auth.users where email = 'email-anda@contoh.com'
-- on conflict (user_id) do nothing;

-- D. TABEL ADMINS KOSONG padahal user sudah dibuat (blok 6 menampilkan
--    di_tabel_admins = false)? Ini terjadi bila user dibuat SEBELUM skema
--    SQL dijalankan, sehingga trigger otomatis tidak sempat mencatatnya.
--    Jalankan sekali untuk mencatat SEMUA user Auth yang ada:
-- insert into public.admins (user_id)
-- select id from auth.users
-- where not exists (select 1 from public.admins)
-- on conflict (user_id) do nothing;

-- E. EMAIL BELUM DIKONFIRMASI (blok 6 menampilkan email_confirmed_at = NULL,
--    login ditolak "Email not confirmed")? Konfirmasi paksa lewat SQL:
-- update auth.users
-- set email_confirmed_at = now(), updated_at = now()
-- where email = 'email-anda@contoh.com';
--    Alternatif permanen: Authentication -> Sign In -> Providers -> Email
--    -> matikan toggle "Confirm email" (lalu buat ulang user).

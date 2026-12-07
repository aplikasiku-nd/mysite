-- ============================================================================
-- APLIKASIKU.ND — sql/perbaikan-policy.sql
-- PERBAIKAN CEPAT: "permission denied for table website_settings"
-- (atau toast "Gagal memuat pengaturan", tombol Masuk tidak merespons)
--
-- PENYEBAB: tabel sudah terbentuk dengan Row Level Security aktif,
-- tetapi kebijakan akses (policy) tidak lengkap — biasanya karena
-- skema SQL sebelumnya dijalankan sebagian atau gagal di tengah jalan.
--
-- ISI FILE INI:
--   1. Tabel admins (jaga-jaga) + fungsi is_admin()
--   2. Mengaktifkan RLS di 9 tabel
--   3. Semua kebijakan publik + admin (9 tabel) + kebijakan Storage
--   4. Trigger "user pertama otomatis menjadi admin" + pencatatan
--      ulang user yang sudah ada ke tabel admins
--
-- AMAN DIJALANKAN BERULANG KALI PUN (semua perintah idempoten).
-- Bila saat Run muncul error "relation ... does not exist" pada tabel
-- lain, artinya tabelnya memang belum ada — jalankan dulu
-- sql/supabase-schema.sql (seluruhnya), lalu file ini sekali lagi.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) TABEL ADMINS + FUNGSI is_admin()
-- ---------------------------------------------------------------------------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins
    where user_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------------
-- 2) AKTIFKAN RLS DI SEMUA TABEL (idempoten)
-- ---------------------------------------------------------------------------
alter table public.categories        enable row level security;
alter table public.applications      enable row level security;
alter table public.inquiries         enable row level security;
alter table public.follow_ups        enable row level security;
alter table public.testimonials      enable row level security;
alter table public.website_settings  enable row level security;
alter table public.faqs              enable row level security;
alter table public.posts             enable row level security;

-- ---------------------------------------------------------------------------
-- 3a) KEBIJAKAN TABEL ADMINS
-- ---------------------------------------------------------------------------
drop policy if exists "Admin boleh melihat daftar admin" on public.admins;
create policy "Admin boleh melihat daftar admin"
  on public.admins for select
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Admin boleh menambah admin" on public.admins;
create policy "Admin boleh menambah admin"
  on public.admins for insert
  with check (public.is_admin());

drop policy if exists "Admin boleh menghapus admin" on public.admins;
create policy "Admin boleh menghapus admin"
  on public.admins for delete
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- 3b) KEBIJAKAN TABEL PUBLIK LAINNYA
-- ---------------------------------------------------------------------------
drop policy if exists "Publik dapat membaca kategori" on public.categories;
create policy "Publik dapat membaca kategori" on public.categories
  for select using (true);
drop policy if exists "Admin mengelola kategori" on public.categories;
create policy "Admin mengelola kategori" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Publik dapat membaca aplikasi" on public.applications;
create policy "Publik dapat membaca aplikasi" on public.applications
  for select using (true);
drop policy if exists "Admin mengelola aplikasi" on public.applications;
create policy "Admin mengelola aplikasi" on public.applications
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Publik dapat mengirim permintaan" on public.inquiries;
create policy "Publik dapat mengirim permintaan" on public.inquiries
  for insert with check (
    char_length(coalesce(full_name,'')) between 2 and 120
    and char_length(coalesce(whatsapp,'')) between 8 and 20
    and position('@' in coalesce(email,'')) > 1
    and char_length(coalesce(description,'')) >= 5
  );
drop policy if exists "Admin membaca prospek" on public.inquiries;
create policy "Admin membaca prospek" on public.inquiries
  for select using (public.is_admin());
drop policy if exists "Admin mengubah prospek" on public.inquiries;
create policy "Admin mengubah prospek" on public.inquiries
  for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admin menghapus prospek" on public.inquiries;
create policy "Admin menghapus prospek" on public.inquiries
  for delete using (public.is_admin());

drop policy if exists "Admin mengelola follow-up" on public.follow_ups;
create policy "Admin mengelola follow-up" on public.follow_ups
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Publik membaca testimoni aktif" on public.testimonials;
create policy "Publik membaca testimoni aktif" on public.testimonials
  for select using (is_active = true);
drop policy if exists "Admin mengelola testimoni" on public.testimonials;
create policy "Admin mengelola testimoni" on public.testimonials
  for all using (public.is_admin()) with check (public.is_admin());

-- INI KEBIJAKAN YANG MEMPERBAIKI ERROR DI SCREENSHOT ANDA:
drop policy if exists "Publik membaca pengaturan" on public.website_settings;
create policy "Publik membaca pengaturan" on public.website_settings
  for select using (true);
drop policy if exists "Admin mengelola pengaturan" on public.website_settings;
create policy "Admin mengelola pengaturan" on public.website_settings
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Publik membaca FAQ aktif" on public.faqs;
create policy "Publik membaca FAQ aktif" on public.faqs
  for select using (is_active = true);
drop policy if exists "Admin mengelola FAQ" on public.faqs;
create policy "Admin mengelola FAQ" on public.faqs
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Publik membaca artikel terbit" on public.posts;
create policy "Publik membaca artikel terbit" on public.posts
  for select using (is_published = true);
drop policy if exists "Admin mengelola artikel" on public.posts;
create policy "Admin mengelola artikel" on public.posts
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- 3c) KEBIJAKAN STORAGE (bucket "media")
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do update set public = true;

drop policy if exists "Publik membaca media" on storage.objects;
create policy "Publik membaca media" on storage.objects
  for select using (bucket_id = 'media');
drop policy if exists "Admin mengunggah media" on storage.objects;
create policy "Admin mengunggah media" on storage.objects
  for insert with check (bucket_id = 'media' and public.is_admin());
drop policy if exists "Admin memperbarui media" on storage.objects;
create policy "Admin memperbarui media" on storage.objects
  for update using (bucket_id = 'media' and public.is_admin());
drop policy if exists "Admin menghapus media" on storage.objects;
create policy "Admin menghapus media" on storage.objects
  for delete using (bucket_id = 'media' and public.is_admin());

-- ---------------------------------------------------------------------------
-- 4) TRIGGER "USER PERTAMA = ADMIN" + CATAT ULANG USER YANG SUDAH ADA
--    (menyembuhkan juga kasus "login ditolak: belum tercatat di admins")
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.admins) = 0 then
    insert into public.admins (user_id) values (new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill: bila tabel admins masih kosong, catat SEMUA user Auth
-- yang sudah ada (kasus: user dibuat sebelum trigger terpasang).
insert into public.admins (user_id)
select id from auth.users
where not exists (select 1 from public.admins)
on conflict (user_id) do nothing;

-- SELESAI. Kembali ke website, tekan Ctrl+Shift+R, lalu login lagi.
-- Toast kuning "Pengaturan gagal dimuat" seharusnya hilang dan
-- tombol Masuk berfungsi. Bila login masih ditolak, pesan di layar
-- kini menjelaskan penyebab persisnya + langkah perbaikannya.

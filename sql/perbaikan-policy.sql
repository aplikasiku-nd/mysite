-- ============================================================================
-- APLIKASIKU.ND — sql/perbaikan-policy.sql  (versi 2 — tangguh)
-- Perbaikan untuk: "permission denied for table admins" saat login,
-- "permission denied for table website_settings", atau kebijakan RLS
-- yang kurang/rusak di database.
--
-- CARA PAKAI: Supabase Dashboard -> SQL Editor -> New query ->
-- salin SELURUH isi file ini -> Run.
--
-- KEUNGGULAN VERSI 2:
--   * Setiap langkah perbaikan dibungkus blok DO terpisah — bila satu
--     langkah gagal, langkah lain TETAP berjalan (tidak rollback total).
--   * Hasilnya terlihat di panel Messages/Results: baris "OK:" atau
--     "GAGAL: <alasan>" untuk setiap langkah.
--   * Aman dijalankan berulang kali.
--
-- Bila masih ada langkah "GAGAL", salin seluruh pesan hasil Run dan
-- bagian DIAGNOSTIK di bawah, lalu kirim ke dukungan.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- BAGIAN 1: DIAGNOSTIK (hanya membaca — selalu berhasil)
-- Lihat hasilnya di panel Results, satu tabel per blok.
-- ---------------------------------------------------------------------------

-- 1a) Tabel + status RLS. rl_enabled harus 'true' untuk semua tabel ini.
select c.relname as tabel,
       c.relrowsecurity as rls_aktif,
       pg_get_userbyid(c.relowner) as pemilik
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'table'
order by c.relname;

-- 1b) Inventaris kebijakan per tabel (jumlah yang benar ada di komentar).
--     admins=3, categories=2, applications=2, inquiries=4, follow_ups=1,
--     testimonials=2, website_settings=2, faqs=2, posts=2,
--     storage.objects (bucket media)=4.
select schemaname, tablename, count(*) as jumlah_policy
from pg_policies
where (schemaname = 'public' and tablename in
        ('admins','categories','applications','inquiries','follow_ups',
         'testimonials','website_settings','faqs','posts'))
   or (schemaname = 'storage' and tablename = 'objects')
group by schemaname, tablename
order by schemaname, tablename;

-- 1c) Hak akses (GRANT) pada tabel admins untuk peran aplikasi.
--     Harus ada minimal SELECT untuk anon dan authenticated.
select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'admins'
  and grantee in ('anon', 'authenticated')
order by grantee, privilege_type;

-- 1d) User Auth vs tabel admins. Kolom di_tabel_admins harus true
--     untuk akun yang dipakai login (aplikasiku.nd@gmail.com).
select u.id, u.email, u.email_confirmed_at,
       (a.user_id is not null) as di_tabel_admins
from auth.users u
left join public.admins a on a.user_id = u.id
order by u.created_at;

-- ---------------------------------------------------------------------------
-- BAGIAN 2: PERBAIKAN (dibungkus per-langkah; laporan di panel Messages)
-- ---------------------------------------------------------------------------

-- 2a) Fungsi is_admin() — inti dari semua kebijakan admin
do $$
begin
  create or replace function public.is_admin()
  returns boolean
  language sql
  security definer
  set search_path = public
  as $fn$
    select exists (
      select 1 from public.admins
      where user_id = auth.uid()
    );
  $fn$;
  raise notice 'OK  : fungsi is_admin() siap';
exception when others then
  raise notice 'GAGAL: fungsi is_admin() -> %', sqlerrm;
end $$;

-- 2b) Pastikan tabel admins ada + RLS aktif
do $$
begin
  create table if not exists public.admins (
    user_id    uuid primary key references auth.users(id) on delete cascade,
    created_at timestamptz not null default now()
  );
  alter table public.admins enable row level security;
  raise notice 'OK  : tabel admins + RLS aktif';
exception when others then
  raise notice 'GAGAL: tabel admins -> %', sqlerrm;
end $$;

-- 2c) Aktifkan RLS di semua tabel aplikasi
do $$
begin
  alter table public.categories        enable row level security;
  alter table public.applications      enable row level security;
  alter table public.inquiries         enable row level security;
  alter table public.follow_ups        enable row level security;
  alter table public.testimonials      enable row level security;
  alter table public.website_settings  enable row level security;
  alter table public.faqs              enable row level security;
  alter table public.posts             enable row level security;
  raise notice 'OK  : RLS aktif di 8 tabel aplikasi';
exception when others then
  raise notice 'GAGAL: aktifkan RLS -> %', sqlerrm;
end $$;

-- 2d) Kebijakan tabel admins (yang memperbaiki error login Anda)
do $$
begin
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
  raise notice 'OK  : 3 kebijakan tabel admins dibuat';
exception when others then
  raise notice 'GAGAL: kebijakan admins -> %', sqlerrm;
end $$;

-- 2e) Kebijakan website_settings (publik baca, admin tulis)
do $$
begin
  drop policy if exists "Publik membaca pengaturan" on public.website_settings;
  create policy "Publik membaca pengaturan" on public.website_settings
    for select using (true);
  drop policy if exists "Admin mengelola pengaturan" on public.website_settings;
  create policy "Admin mengelola pengaturan" on public.website_settings
    for all using (public.is_admin()) with check (public.is_admin());
  raise notice 'OK  : kebijakan website_settings dibuat';
exception when others then
  raise notice 'GAGAL: kebijakan website_settings -> %', sqlerrm;
end $$;

-- 2f) Kebijakan categories + applications
do $$
begin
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
  raise notice 'OK  : kebijakan categories + applications dibuat';
exception when others then
  raise notice 'GAGAL: kebijakan categories/applications -> %', sqlerrm;
end $$;

-- 2g) Kebijakan inquiries (formulir kontak) + follow_ups
do $$
begin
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
  raise notice 'OK  : kebijakan inquiries + follow_ups dibuat';
exception when others then
  raise notice 'GAGAL: kebijakan inquiries/follow_ups -> %', sqlerrm;
end $$;

-- 2h) Kebijakan testimonials + faqs + posts
do $$
begin
  drop policy if exists "Publik membaca testimoni aktif" on public.testimonials;
  create policy "Publik membaca testimoni aktif" on public.testimonials
    for select using (is_active = true);
  drop policy if exists "Admin mengelola testimoni" on public.testimonials;
  create policy "Admin mengelola testimoni" on public.testimonials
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
  raise notice 'OK  : kebijakan testimonials + faqs + posts dibuat';
exception when others then
  raise notice 'GAGAL: kebijakan testimonials/faqs/posts -> %', sqlerrm;
end $$;

-- 2i) Bucket media + kebijakan Storage
do $$
begin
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
  raise notice 'OK  : bucket media + 4 kebijakan storage dibuat';
exception when others then
  raise notice 'GAGAL: storage -> %', sqlerrm;
end $$;

-- 2j) Hak akses dasar (GRANT) — meniru bawaan Supabase; RLS tetap
--     menjaga baris mana yang boleh disentuh, jadi ini aman.
do $$
begin
  grant usage on schema public to anon, authenticated;
  grant all on all tables in schema public to anon, authenticated;
  grant all on all sequences in schema public to anon, authenticated;
  raise notice 'OK  : GRANT dasar diberikan ke anon + authenticated';
exception when others then
  raise notice 'GAGAL: GRANT dasar -> %', sqlerrm;
end $$;

-- 2k) Trigger "user pertama otomatis menjadi admin"
do $$
begin
  create or replace function public.handle_new_user()
  returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $fn$
  begin
    if (select count(*) from public.admins) = 0 then
      insert into public.admins (user_id) values (new.id);
    end if;
    return new;
  end;
  $fn$;
  drop trigger if exists on_auth_user_created on auth.users;
  create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();
  raise notice 'OK  : trigger handle_new_user siap';
exception when others then
  raise notice 'GAGAL: trigger handle_new_user -> %', sqlerrm;
end $$;

-- 2l) Catat user Auth yang sudah ada ke tabel admins (bila masih kosong)
do $$
declare jml int := 0;
begin
  if not exists (select 1 from public.admins) then
    insert into public.admins (user_id)
    select id from auth.users
    on conflict (user_id) do nothing;
    get diagnostics jml = row_count;
  end if;
  raise notice 'OK  : backfill admins selesai, % user dicatat', jml;
exception when others then
  raise notice 'GAGAL: backfill admins -> %', sqlerrm;
end $$;

-- ===========================================================================
-- SELESAI. Cara membaca hasil:
--   * Semua baris "OK"            -> kembali ke website, Ctrl+Shift+R, login.
--   * Ada baris "GAGAL"           -> salin pesan GAGAL + hasil BAGIAN 1,
--                                    kirim untuk analisis lanjutan.
--   * Login masih ditolak "belum tercatat di tabel admins" padahal baris
--     1d menunjukkan di_tabel_admins = true -> tekan Ctrl+Shift+R (cache JS).
-- ===========================================================================

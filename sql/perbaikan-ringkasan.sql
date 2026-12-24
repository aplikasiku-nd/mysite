-- ============================================================================
-- APLIKASIKU.ND — sql/perbaikan-ringkasan.sql  (v1.11.1 — tangguh)
-- Perbaikan untuk: "Gagal memuat ringkasan — permission denied for table
-- monthly_summaries" (dan/atau "permission denied for table notifications")
-- pada panel admin > Ringkasan Bulanan / lonceng notifikasi.
--
-- PENYEBAB:
--   Tabel monthly_summaries & notifications MEMANG ADA (bila tidak ada,
--   pesannya "relation ... does not exist"), tetapi peran database aplikasi
--   (anon / authenticated) TIDAK MENDAPAT HAK AKSES (GRANT). Di Supabase ini
--   terjadi bila SQL dibuat/dijalankan lewat sesi yang mengeksekusi sebagai
--   peran `supabase_admin` — hak akses otomatis (default privileges) hanya
--   terpasang untuk tabel yang dibuat oleh peran `postgres`.
--
-- CARA PAKAI: Supabase Dashboard -> SQL Editor -> New query ->
--   salin SELURUH isi file ini -> Run.
--
-- KEUNGGULAN (pola sama dengan sql/perbaikan-policy.sql v2):
--   * Setiap langkah dibungkus blok DO terpisah — bila satu langkah gagal,
--     langkah lain TETAP berjalan (tidak rollback total).
--   * Hasil terlihat di panel Messages: baris "OK:" / "GAGAL: <alasan>".
--   * Aman dijalankan berulang kali (idempoten).
--
-- Bila masih ada langkah "GAGAL", salin seluruh pesan hasil Run beserta
-- hasil BAGIAN 1 (diagnostik) untuk dilaporkan.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- BAGIAN 1: DIAGNOSTIK (hanya membaca — selalu berhasil)
-- ---------------------------------------------------------------------------

-- 1a) Pemilik tabel + status RLS. Perhatikan kolom pemilik: bila bukan
--     'postgres', itulah akar masalah "permission denied".
select c.relname as tabel,
       pg_get_userbyid(c.relowner) as pemilik,
       c.relrowsecurity as rls_aktif
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('monthly_summaries', 'notifications')
order by c.relname;

-- 1b) Hak akses (GRANT) kedua tabel untuk peran aplikasi.
--     Idealnya anon + authenticated masing-masing punya
--     SELECT, INSERT, UPDATE, DELETE. Kosong = inilah penyebabnya.
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('monthly_summaries', 'notifications')
  and grantee in ('anon', 'authenticated', 'service_role')
order by table_name, grantee, privilege_type;

-- 1c) Inventaris kebijakan (jumlah yang benar ada di komentar).
--     monthly_summaries=2, notifications=4.
select tablename, count(*) as jumlah_policy
from pg_policies
where schemaname = 'public'
  and tablename in ('monthly_summaries', 'notifications')
group by tablename
order by tablename;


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
  revoke execute on function public.is_admin() from public;
  grant execute on function public.is_admin() to anon, authenticated;
  raise notice 'OK  : fungsi is_admin() siap';
exception when others then
  raise notice 'GAGAL: fungsi is_admin() -> %', sqlerrm;
end $$;

-- 2b) Pastikan kedua tabel ada + RLS aktif (idempoten)
do $$
begin
  create table if not exists public.notifications (
    id         uuid primary key default gen_random_uuid(),
    type       text not null default 'sistem',
    title      text not null,
    message    text not null default '',
    link       text not null default '',
    icon       text not null default 'fa-solid fa-bell',
    is_read    boolean not null default false,
    created_at timestamptz not null default now()
  );
  create table if not exists public.monthly_summaries (
    id                uuid primary key default gen_random_uuid(),
    period            text not null unique,
    inquiries_total   integer not null default 0,
    inquiries_deal    integer not null default 0,
    follow_ups_total  integer not null default 0,
    apps_added        integer not null default 0,
    apps_updated      integer not null default 0,
    conversion_rate   numeric(5,2) not null default 0,
    top_need          text not null default '',
    detail            jsonb not null default '{}'::jsonb,
    generated_at      timestamptz not null default now(),
    created_at        timestamptz not null default now()
  );
  alter table public.notifications     enable row level security;
  alter table public.monthly_summaries enable row level security;
  raise notice 'OK  : tabel notifications + monthly_summaries siap (RLS aktif)';
exception when others then
  raise notice 'GAGAL: siapkan tabel -> %', sqlerrm;
end $$;

-- 2c) PULIHKAN PEMILIK ke postgres — akar perbaikan "permission denied".
--     Bila tabel dibuat oleh supabase_admin, GRANT dari sesi postgres akan
--     ditolak ("must be owner"); mengubah pemilik dulu membuat langkah 2d
--     selalu bisa berjalan.
do $$
begin
  alter table public.notifications     owner to postgres;
  alter table public.monthly_summaries owner to postgres;
  raise notice 'OK  : pemilik kedua tabel kini postgres';
exception when others then
  raise notice 'GAGAL: ubah pemilik tabel -> % (lanjut ke langkah GRANT)', sqlerrm;
end $$;

-- 2d) PASANG GRANT untuk peran aplikasi — inti perbaikan error ini
do $$
begin
  grant usage on schema public to anon, authenticated, service_role;
  grant select, insert, update, delete
    on public.notifications to anon, authenticated, service_role;
  grant select, insert, update, delete
    on public.monthly_summaries to anon, authenticated, service_role;
  raise notice 'OK  : GRANT SELECT/INSERT/UPDATE/DELETE terpasang di 2 tabel';
exception when others then
  raise notice 'GAGAL: GRANT tabel -> %', sqlerrm;
end $$;

-- 2e) Default privileges agar TABEL BARU di masa depan tidak mengulang
--     masalah yang sama (untuk peran postgres)
do $$
begin
  alter default privileges for role postgres in schema public
    grant all on tables to anon, authenticated, service_role;
  alter default privileges for role postgres in schema public
    grant all on sequences to anon, authenticated, service_role;
  raise notice 'OK  : default privileges diperbarui (peran postgres)';
exception when others then
  raise notice 'GAGAL: default privileges -> %', sqlerrm;
end $$;

-- 2f) Kebijakan RLS notifications (4) — hanya admin
do $$
begin
  drop policy if exists "Admin membaca notifikasi" on public.notifications;
  create policy "Admin membaca notifikasi"
    on public.notifications for select
    using (public.is_admin());
  drop policy if exists "Admin mengubah notifikasi" on public.notifications;
  create policy "Admin mengubah notifikasi"
    on public.notifications for update
    using (public.is_admin()) with check (public.is_admin());
  drop policy if exists "Admin menambah notifikasi" on public.notifications;
  create policy "Admin menambah notifikasi"
    on public.notifications for insert
    with check (public.is_admin());
  drop policy if exists "Admin menghapus notifikasi" on public.notifications;
  create policy "Admin menghapus notifikasi"
    on public.notifications for delete
    using (public.is_admin());
  raise notice 'OK  : 4 kebijakan tabel notifications dibuat';
exception when others then
  raise notice 'GAGAL: kebijakan notifications -> %', sqlerrm;
end $$;

-- 2g) Kebijakan RLS monthly_summaries (2) — hanya admin
do $$
begin
  drop policy if exists "Admin membaca ringkasan" on public.monthly_summaries;
  create policy "Admin membaca ringkasan"
    on public.monthly_summaries for select
    using (public.is_admin());
  drop policy if exists "Admin mengelola ringkasan" on public.monthly_summaries;
  create policy "Admin mengelola ringkasan"
    on public.monthly_summaries for all
    using (public.is_admin()) with check (public.is_admin());
  raise notice 'OK  : 2 kebijakan tabel monthly_summaries dibuat';
exception when others then
  raise notice 'GAGAL: kebijakan monthly_summaries -> %', sqlerrm;
end $$;

-- 2h) Trigger notifikasi inquiry (function + trigger) — idempoten
do $$
begin
  create or replace function public.apknd_notify_inquiry()
  returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $fn$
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
    elsif (tg_op = 'UPDATE' and new.status = 'Deal'
           and coalesce(old.status, '') <> 'Deal') then
      insert into public.notifications (type, title, message, link, icon)
      values (
        'deal',
        'Prospek Deal!',
        coalesce(new.full_name, 'Pemohon') ||
          coalesce(' — ' || nullif(new.inquiry_type, ''), '') ||
          ' resmi menjadi klien',
        '#/prospek',
        'fa-solid fa-handshake'
      );
    end if;
    return new;
  end;
  $fn$;
  revoke execute on function public.apknd_notify_inquiry() from public;
  revoke execute on function public.apknd_notify_inquiry() from anon;
  drop trigger if exists trg_apknd_notify_inquiry on public.inquiries;
  create trigger trg_apknd_notify_inquiry
    after insert or update of status
    on public.inquiries
    for each row execute function public.apknd_notify_inquiry();
  raise notice 'OK  : trigger notifikasi inquiry siap';
exception when others then
  raise notice 'GAGAL: trigger notifikasi -> % (fitur notifikasi inquiry saja)', sqlerrm;
end $$;

-- 2i) Realtime: identitas replikasi + pendaftaran publication (non-fatal)
do $$
declare
  t text;
  tabel text[] := array['public.notifications', 'public.monthly_summaries'];
begin
  alter table public.notifications     replica identity full;
  alter table public.monthly_summaries replica identity full;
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
      raise notice 'OK  : realtime ditambahkan: %', t;
    else
      raise notice 'OK  : realtime sudah terdaftar: %', t;
    end if;
  end loop;
exception when others then
  raise notice 'GAGAL: realtime/publication -> % (dashboard tetap berjalan tanpa realtime)', sqlerrm;
end $$;


-- ---------------------------------------------------------------------------
-- BAGIAN 3: VERIFIKASI SETELAH PERBAIKAN
-- ---------------------------------------------------------------------------

-- 3a) Pemilik & GRANT kini harus benar:
select c.relname as tabel,
       pg_get_userbyid(c.relowner) as pemilik,
       count(g.privilege_type) filter (
         where g.grantee in ('anon', 'authenticated')) as grant_ke_peran_app
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
left join information_schema.role_table_grants g
       on g.table_schema = 'public'
      and g.table_name = c.relname
where n.nspname = 'public'
  and c.relname in ('monthly_summaries', 'notifications')
group by c.relname, c.relowner
order by c.relname;
-- Harapan: pemilik = postgres, grant_ke_peran_app >= 8 per tabel.

-- 3b) Uji baca via REST (jalankan di SQL Editor — simulasi peran aplikasi):
--   set local role authenticated;
--   select count(*) from public.monthly_summaries;   -- harus 0/lebih, BUKAN error
--   reset role;
-- Setelah ini: muat ulang halaman admin (Ctrl+Shift+R). Pesan merah hilang
-- dan riwayat ringkasan bulanan tampil normal.
-- ============================================================================

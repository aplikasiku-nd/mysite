-- ============================================================================
-- APLIKASIKU.ND — sql/tambah-demo.sql
-- FITUR APLIKASI DEMO (index.html)
-- ----------------------------------------------------------------------------
-- Fungsi : menambahkan tabel app_demos + kolom bendera di applications +
--          trigger sinkronisasi + kebijakan RLS, agar admin dapat mengunggah
--          file index.html sebagai demo yang BISA DICOBA pengunjung
--          (lewat halaman demo.html) tetapi TIDAK bisa diunduh langsung
--          kecuali admin mengizinkannya (izin unduh per aplikasi).
--
-- UNTUK SIAPA:
--   Database yang SUDAH terpasang schema lama (belum ada tabel app_demos).
--   Untuk instalasi BARU, cukup jalankan sql/supabase-schema.sql —
--   fitur ini sudah termasuk di dalamnya (bagian 13).
--
-- CARA PAKAI:
--   Supabase Dashboard -> SQL Editor -> New query -> tempel seluruh isi
--   file ini -> Run. Semua langkah aman dijalankan ulang (idempoten).
--   Hasil tiap langkah dilaporkan di panel Run result: "OK :" atau
--   "GAGAL: ... -> <penyebab>". Satu langkah gagal TIDAK menggagalkan
--   langkah lain (tiap langkah dibungkus blok tersendiri).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- BAGIAN 0: pastikan fungsi is_admin() tersedia (dipakai kebijakan RLS)
-- ---------------------------------------------------------------------------
do $$
begin
  create or replace function public.is_admin()
  returns boolean
  language sql
  security definer
  set search_path = public
  as $f$
    select exists (
      select 1 from public.admins
      where user_id = auth.uid()
    );
  $f$;
  raise notice 'OK : fungsi is_admin() siap';
exception when others then
  raise notice 'GAGAL: fungsi is_admin() -> %', sqlerrm;
end $$;

-- ---------------------------------------------------------------------------
-- BAGIAN 1: kolom bendera di tabel applications
-- ---------------------------------------------------------------------------
do $$
begin
  alter table public.applications
    add column if not exists has_demo boolean not null default false;
  alter table public.applications
    add column if not exists demo_allow_download boolean not null default false;
  raise notice 'OK : kolom has_demo & demo_allow_download di applications siap';
exception when others then
  raise notice 'GAGAL: kolom applications -> %', sqlerrm;
end $$;

-- ---------------------------------------------------------------------------
-- BAGIAN 2: tabel app_demos (1 demo index.html per aplikasi)
-- ---------------------------------------------------------------------------
do $$
begin
  create table if not exists public.app_demos (
    id             uuid primary key default gen_random_uuid(),
    application_id uuid not null references public.applications(id) on delete cascade,
    file_name      text not null default 'index.html',
    content        text not null,
    size_bytes     integer not null default 0,
    allow_download boolean not null default false,
    created_at     timestamptz not null default now(),
    updated_at     timestamptz not null default now(),
    unique (application_id)
  );
  create index if not exists idx_app_demos_app on public.app_demos(application_id);
  raise notice 'OK : tabel app_demos siap';
exception when others then
  raise notice 'GAGAL: tabel app_demos -> %', sqlerrm;
end $$;

-- ---------------------------------------------------------------------------
-- BAGIAN 3: aktifkan RLS + GRANT dasar
-- ---------------------------------------------------------------------------
do $$
begin
  alter table public.app_demos enable row level security;
  grant select on table public.app_demos to anon, authenticated;
  grant insert, update, delete on table public.app_demos to authenticated;
  raise notice 'OK : RLS + GRANT app_demos siap';
exception when others then
  raise notice 'GAGAL: RLS/GRANT app_demos -> %', sqlerrm;
end $$;

-- ---------------------------------------------------------------------------
-- BAGIAN 4: kebijakan RLS
--   - Publik boleh MEMBACA: diperlukan agar demo tampil di halaman viewer.
--     Tidak ada tautan file langsung; unduhan dikendalikan allow_download.
--   - Mengunggah/mengubah/menghapus: hanya admin (tabel admins).
-- ---------------------------------------------------------------------------
do $$
begin
  drop policy if exists "Publik dapat membaca demo" on public.app_demos;
  create policy "Publik dapat membaca demo" on public.app_demos
    for select using (true);

  drop policy if exists "Admin mengelola demo" on public.app_demos;
  create policy "Admin mengelola demo" on public.app_demos
    for all using (public.is_admin()) with check (public.is_admin());

  raise notice 'OK : kebijakan RLS app_demos siap';
exception when others then
  raise notice 'GAGAL: kebijakan app_demos -> %', sqlerrm;
end $$;

-- ---------------------------------------------------------------------------
-- BAGIAN 5: trigger sinkronisasi bendera has_demo / demo_allow_download
--   di applications, sehingga halaman publik langsung tahu aplikasi mana
--   yang punya demo dan apakah unduhannya diizinkan.
-- ---------------------------------------------------------------------------
do $$
begin
  create or replace function public.sync_demo_flags()
  returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $fn$
  declare
    v_app   uuid;
    v_count integer;
    v_allow boolean;
  begin
    v_app := case when tg_op = 'DELETE' then old.application_id else new.application_id end;

    select count(*), coalesce(bool_or(allow_download), false)
      into v_count, v_allow
      from public.app_demos
      where application_id = v_app;

    update public.applications
      set has_demo            = (v_count > 0),
          demo_allow_download = v_allow
      where id = v_app;

    return case when tg_op = 'DELETE' then old else new end;
  end;
  $fn$;

  drop trigger if exists trg_demo_flags on public.app_demos;
  create trigger trg_demo_flags
    after insert or update or delete on public.app_demos
    for each row execute function public.sync_demo_flags();

  raise notice 'OK : trigger sinkronisasi bendera demo siap';
exception when others then
  raise notice 'GAGAL: trigger sinkronisasi -> %', sqlerrm;
end $$;

-- ---------------------------------------------------------------------------
-- BAGIAN 6: laporan akhir — isi tabel app_demos saat ini
-- ---------------------------------------------------------------------------
do $$
declare
  n integer;
begin
  select count(*) into n from public.app_demos;
  raise notice 'INFO: jumlah demo terpasang saat ini: %', n;
  raise notice 'SELESAI. Terakhir: muat ulang panel admin (Ctrl+Shift+R).';
exception when others then
  raise notice 'GAGAL: laporan akhir -> %', sqlerrm;
end $$;

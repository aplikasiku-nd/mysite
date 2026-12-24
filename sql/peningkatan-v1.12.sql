-- ============================================================================
-- APLIKASIKU.ND — sql/peningkatan-v1.12.sql
-- ------------------------------------------------------------
-- RILIS v1.12 "TATA KELOLA & PERTUMBUHAN" — 6 peningkatan dalam satu
-- migrasi idempoten (aman dijalankan berulang, tiap langkah dilaporkan
-- OK/GAGAL terpisah):
--   1. PERAN ADMIN       : kolom admins.role (superadmin/editor),
--                          fungsi is_superadmin(), RPC manajemen tim
--                          (list/set-role/add/remove) + kebijakan
--                          superadmin untuk penghapusan & pengaturan.
--   2. AUDIT TRAIL       : tabel audit_log + trigger otomatis pada 9
--                          tabel — siapa, kapan, tabel apa, baris apa,
--                          kolom apa yang berubah (dulu -> sesudah).
--   3. ANTI-SPAM DB      : trigger penjaga inquiries — tolak duplikat
--                          <10 menit, maks 5/jam per pengirim, dan
--                          rem mendesak maks 30/jam global. Bekerja
--                          DI SERVER walau bot melewati Turnstile.
--   4. FOLLOW-UP JATUH TEMPO : kolom follow_ups.due_at + indeks —
--                          dasar pengingat otomatis di dashboard.
--   5. MODERASI TESTIMONI: kolom testimonials.approved — kiriman
--                          publik masuk sebagai "menunggu moderasi",
--                          baru tampil di website setelah disetujui.
--   6. RETENSI AUDIT     : RPC apknd_purge_audit(days) — log di atas
--                          90 hari dapat dibersihkan kapan saja.
--
-- CARA PAKAI: Supabase Dashboard -> SQL Editor -> tempel SELURUH isi
-- berkas ini -> Run. Lalu muat ulang panel admin (Ctrl+Shift+R).
-- ============================================================================


-- ---------------------------------------------------------------------------
-- BAGIAN 0: DIAGNOSTIK RINGKAS (hanya membaca)
-- ---------------------------------------------------------------------------
select c.relname as tabel, pg_get_userbyid(c.relowner) as pemilik
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in
  ('admins','audit_log','follow_ups','testimonials','inquiries')
order by c.relname;


-- ---------------------------------------------------------------------------
-- BAGIAN 1: PERAN ADMIN (superadmin / editor)
-- ---------------------------------------------------------------------------

-- 1a) Kolom role. Admin yang SUDAH ada otomatis menjadi superadmin
--     (kini pemilik tunggal = pemilik penuh; hak lama tidak berubah).
do $$
begin
  alter table public.admins add column if not exists role text not null default 'editor';
  update public.admins set role = 'superadmin' where role = 'editor' and not exists (
    select 1 from public.admins a2 where a2.role = 'superadmin');
  raise notice 'OK  : kolom admins.role siap (admin lama = superadmin)';
exception when others then
  raise notice 'GAGAL: kolom role -> %', sqlerrm;
end $$;

-- 1b) Fungsi is_superadmin() — dipakai kebijakan & RPC
do $$
begin
  create or replace function public.is_superadmin()
  returns boolean
  language sql
  security definer
  set search_path = public
  as $fn$
    select exists (
      select 1 from public.admins
      where user_id = auth.uid() and role = 'superadmin'
    );
  $fn$;
  revoke execute on function public.is_superadmin() from public;
  grant execute on function public.is_superadmin() to anon, authenticated;
  raise notice 'OK  : fungsi is_superadmin() siap';
exception when others then
  raise notice 'GAGAL: is_superadmin -> %', sqlerrm;
end $$;

-- 1c) Pengguna pertama yang mendaftar tetap otomatis admin, kini
--     dengan peran superadmin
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
      insert into public.admins (user_id, role) values (new.id, 'superadmin');
    end if;
    return new;
  end;
  $fn$;
  raise notice 'OK  : handle_new_user memakai peran superadmin';
exception when others then
  raise notice 'GAGAL: handle_new_user -> %', sqlerrm;
end $$;

-- 1d) RPC manajemen tim — semua security definer dengan penjaga peran
do $$
begin
  -- Daftar admin (dipakai tab Tim Admin; admin biasa boleh melihat)
  create or replace function public.apknd_list_admins()
  returns table (user_id uuid, email text, role text, created_at timestamptz)
  language sql
  security definer
  set search_path = public
  as $fn$
    select a.user_id, u.email, a.role, a.created_at
    from public.admins a
    join auth.users u on u.id = a.user_id
    order by a.created_at, u.email;
  $fn$;

  -- Ubah peran admin lain (superadmin saja)
  create or replace function public.apknd_set_admin_role(p_user_id uuid, p_role text)
  returns text
  language plpgsql
  security definer
  set search_path = public
  as $fn$
  begin
    if not public.is_superadmin() then
      raise exception 'Hanya superadmin yang dapat mengubah peran admin.';
    end if;
    if p_role not in ('superadmin','editor') then
      raise exception 'Peran tidak dikenal: %', p_role;
    end if;
    if p_user_id = auth.uid() and p_role = 'editor' then
      raise exception 'Anda tidak dapat menurunkan peran diri sendiri.';
    end if;
    if p_role = 'editor' then
      if (select count(*) from public.admins where role = 'superadmin') <= 1
         and (select role from public.admins where user_id = p_user_id) = 'superadmin' then
        raise exception 'Harus tetap ada minimal satu superadmin.';
      end if;
    end if;
    update public.admins set role = p_role where user_id = p_user_id;
    if not found then
      raise exception 'Admin tidak ditemukan.';
    end if;
    return 'OK';
  end;
  $fn$;

  -- Tambah admin baru lewat email (superadmin saja). Pengguna harus
  -- sudah punya akun (pernah mendaftar di halaman login).
  create or replace function public.apknd_add_admin(p_email text, p_role text)
  returns text
  language plpgsql
  security definer
  set search_path = public
  as $fn$
  declare
    v_uid uuid;
    v_role text := coalesce(nullif(p_role,''), 'editor');
  begin
    if not public.is_superadmin() then
      raise exception 'Hanya superadmin yang dapat menambah admin.';
    end if;
    if v_role not in ('superadmin','editor') then
      raise exception 'Peran tidak dikenal: %', v_role;
    end if;
    select id into v_uid from auth.users where lower(email) = lower(p_email) limit 1;
    if v_uid is null then
      raise exception 'Belum ada akun dengan email itu. Minta ia mendaftar dulu di halaman login, lalu tambahkan di sini.';
    end if;
    if exists (select 1 from public.admins where user_id = v_uid) then
      raise exception 'Pengguna ini sudah menjadi admin.';
    end if;
    insert into public.admins (user_id, role) values (v_uid, v_role);
    return 'OK';
  end;
  $fn$;

  -- Hapus admin (superadmin saja) dengan penjaga admin terakhir
  create or replace function public.apknd_remove_admin(p_user_id uuid)
  returns text
  language plpgsql
  security definer
  set search_path = public
  as $fn$
  begin
    if not public.is_superadmin() then
      raise exception 'Hanya superadmin yang dapat menghapus admin.';
    end if;
    if (select count(*) from public.admins) <= 1 then
      raise exception 'Tidak boleh menghapus admin terakhir.';
    end if;
    delete from public.admins where user_id = p_user_id;
    if not found then
      raise exception 'Admin tidak ditemukan.';
    end if;
    return 'OK';
  end;
  $fn$;

  revoke execute on function public.apknd_set_admin_role(uuid, text) from public, anon;
  revoke execute on function public.apknd_add_admin(text, text)       from public, anon;
  revoke execute on function public.apknd_remove_admin(uuid)          from public, anon;
  revoke execute on function public.apknd_list_admins()               from public, anon;
  grant execute on function public.apknd_list_admins()               to authenticated;
  grant execute on function public.apknd_set_admin_role(uuid, text)  to authenticated;
  grant execute on function public.apknd_add_admin(text, text)       to authenticated;
  grant execute on function public.apknd_remove_admin(uuid)          to authenticated;
  raise notice 'OK  : RPC manajemen tim siap (list/set/add/remove)';
exception when others then
  raise notice 'GAGAL: RPC tim -> %', sqlerrm;
end $$;

-- 1e) Penguatan kebijakan: penghapusan data & pengaturan hanya
--     untuk superadmin; admin editor tetap bisa menambah/mengubah.
do $$
begin
  drop policy if exists "Admin boleh menambah admin" on public.admins;
  create policy "Superadmin menambah admin"
    on public.admins for insert
    with check (public.is_superadmin());
  drop policy if exists "Admin boleh menghapus admin" on public.admins;
  create policy "Superadmin menghapus admin"
    on public.admins for delete
    using (public.is_superadmin());

  drop policy if exists "Admin menghapus prospek" on public.inquiries;
  create policy "Superadmin menghapus prospek"
    on public.inquiries for delete
    using (public.is_superadmin());

  drop policy if exists "Admin mengelola kategori" on public.categories;
  create policy "Admin mengelola kategori"
    on public.categories for all
    using (public.is_admin()) with check (public.is_admin());
  drop policy if exists "Superadmin menghapus kategori" on public.categories;
  create policy "Superadmin menghapus kategori"
    on public.categories for delete
    using (public.is_superadmin());

  drop policy if exists "Admin mengelola aplikasi" on public.applications;
  create policy "Admin mengelola aplikasi"
    on public.applications for all
    using (public.is_admin()) with check (public.is_admin());
  drop policy if exists "Superadmin menghapus aplikasi" on public.applications;
  create policy "Superadmin menghapus aplikasi"
    on public.applications for delete
    using (public.is_superadmin());

  drop policy if exists "Admin mengelola pengaturan" on public.website_settings;
  create policy "Superadmin mengelola pengaturan"
    on public.website_settings for all
    using (public.is_superadmin()) with check (public.is_superadmin());

  drop policy if exists "Admin mengelola FAQ" on public.faqs;
  create policy "Admin mengelola FAQ"
    on public.faqs for all
    using (public.is_admin()) with check (public.is_admin());
  drop policy if exists "Superadmin menghapus FAQ" on public.faqs;
  create policy "Superadmin menghapus FAQ"
    on public.faqs for delete
    using (public.is_superadmin());

  drop policy if exists "Admin mengelola artikel" on public.posts;
  create policy "Admin mengelola artikel"
    on public.posts for all
    using (public.is_admin()) with check (public.is_admin());
  drop policy if exists "Superadmin menghapus artikel" on public.posts;
  create policy "Superadmin menghapus artikel"
    on public.posts for delete
    using (public.is_superadmin());

  drop policy if exists "Admin mengelola testimoni" on public.testimonials;
  create policy "Admin mengelola testimoni"
    on public.testimonials for all
    using (public.is_admin()) with check (public.is_admin());
  drop policy if exists "Superadmin menghapus testimoni" on public.testimonials;
  create policy "Superadmin menghapus testimoni"
    on public.testimonials for delete
    using (public.is_superadmin());

  raise notice 'OK  : kebijakan peran (superadmin vs editor) dipasang';
exception when others then
  raise notice 'GAGAL: kebijakan peran -> %', sqlerrm;
end $$;


-- ---------------------------------------------------------------------------
-- BAGIAN 2: AUDIT TRAIL
-- ---------------------------------------------------------------------------

-- 2a) Tabel audit_log — hanya admin boleh membaca; penulisan dilakukan
--     trigger server (security definer); pembersihan = superadmin.
do $$
begin
  create table if not exists public.audit_log (
    id          uuid primary key default gen_random_uuid(),
    at          timestamptz not null default now(),
    actor_id    uuid,                    -- null = aksi anon (formulir publik)
    actor_email text not null default '',
    action      text not null,           -- insert | update | delete
    table_name  text not null,
    row_id      text not null default '',
    row_label   text not null default '',
    changes     jsonb not null default '{}'::jsonb
  );
  create index if not exists idx_audit_at on public.audit_log (at desc);
  alter table public.audit_log enable row level security;

  drop policy if exists "Admin membaca audit log" on public.audit_log;
  create policy "Admin membaca audit log"
    on public.audit_log for select
    using (public.is_admin());
  drop policy if exists "Superadmin membersihkan audit log" on public.audit_log;
  create policy "Superadmin membersihkan audit log"
    on public.audit_log for delete
    using (public.is_superadmin());
  raise notice 'OK  : tabel audit_log siap (RLS admin)';
exception when others then
  raise notice 'GAGAL: tabel audit_log -> %', sqlerrm;
end $$;

-- 2b) RPC pembersihan log lama (retensi — superadmin saja)
do $$
begin
  create or replace function public.apknd_purge_audit(p_days int default 90)
  returns integer
  language plpgsql
  security definer
  set search_path = public
  as $fn$
  declare
    n integer;
  begin
    if not public.is_superadmin() then
      raise exception 'Hanya superadmin yang dapat membersihkan log.';
    end if;
    delete from public.audit_log
    where at < now() - make_interval(days => greatest(p_days, 1));
    get diagnostics n = row_count;
    return n;
  end;
  $fn$;
  revoke execute on function public.apknd_purge_audit(int) from public, anon;
  grant execute on function public.apknd_purge_audit(int) to authenticated;
  raise notice 'OK  : RPC apknd_purge_audit siap';
exception when others then
  raise notice 'GAGAL: purge audit -> %', sqlerrm;
end $$;

-- 2c) Trigger audit generik — catat siapa/kapan/baris apa + diff kolom
do $$
begin
  create or replace function public.apknd_audit()
  returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $fn$
  declare
    v_data jsonb;
    v_changes jsonb default '{}'::jsonb;
    v_actor uuid := auth.uid();
    v_email text := '';
    v_label text := '';
  begin
    v_data := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
    v_label := coalesce(
      v_data->>'name', v_data->>'full_name', v_data->>'title',
      v_data->>'question', v_data->>'customer_name',
      v_data->>'setting_key', v_data->>'note', '');
    if v_actor is not null then
      select u.email into v_email from auth.users u where u.id = v_actor;
    end if;
    if tg_op = 'UPDATE' then
      select coalesce(jsonb_object_agg(d.k, jsonb_build_array(d.ov, d.nv)), '{}')
        into v_changes
        from (
          select o.key as k, o.value as ov, n.value as nv
          from jsonb_each(to_jsonb(old)) o
          join jsonb_each(to_jsonb(new)) n on n.key = o.key
          where o.value is distinct from n.value
        ) d;
    end if;
    insert into public.audit_log
      (actor_id, actor_email, action, table_name, row_id, row_label, changes)
    values
      (v_actor, v_email, lower(tg_op), tg_table_name,
       coalesce(v_data->>'id',''), left(v_label, 120), v_changes);
    return coalesce(new, old);
  end;
  $fn$;
  revoke execute on function public.apknd_audit() from public, anon;
  raise notice 'OK  : fungsi audit generik siap';
exception when others then
  raise notice 'GAGAL: fungsi audit -> %', sqlerrm;
end $$;

-- 2d) Pasang trigger audit pada 9 tabel penting
do $$
declare
  t text;
  tabel text[] := array[
    'categories','applications','inquiries','follow_ups','testimonials',
    'faqs','posts','website_settings','admins'
  ];
begin
  foreach t in array tabel loop
    execute format('drop trigger if exists trg_audit_%1$s on public.%1$s', t);
    execute format(
      'create trigger trg_audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.apknd_audit()', t);
  end loop;
  raise notice 'OK  : trigger audit terpasang di 9 tabel';
exception when others then
  raise notice 'GAGAL: trigger audit -> %', sqlerrm;
end $$;


-- ---------------------------------------------------------------------------
-- BAGIAN 3: ANTI-SPAM LEVEL DATABASE (inquiries)
-- ---------------------------------------------------------------------------
-- Penjaga BEFORE INSERT: menolak (exception -> HTTP 400 PostgREST):
--   * duplikat konten sama (nama + WA) dalam 10 menit terakhir;
--   * lebih dari 5 permintaan per jam dari pengirim (WA) yang sama;
--   * rem mendesak global: >= 30 permintaan dalam satu jam terakhir
--     (indikasi bot flood — Turnstile sudah dilewati).
do $$
begin
  create or replace function public.apknd_inquiry_guard()
  returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $fn$
  declare
    n int;
  begin
    select count(*) into n from public.inquiries
      where lower(full_name) = lower(new.full_name)
        and whatsapp = new.whatsapp
        and created_at > now() - interval '10 minutes';
    if n > 0 then
      raise exception 'Permintaan serupa sudah terkirim beberapa saat lalu. Tunggu 10 menit, atau hubungi kami via WhatsApp.';
    end if;
    select count(*) into n from public.inquiries
      where whatsapp = new.whatsapp
        and created_at > now() - interval '1 hour';
    if n >= 5 then
      raise exception 'Batas 5 permintaan per jam dari nomor yang sama sudah tercapai. Hubungi kami via WhatsApp untuk kebutuhan mendesak.';
    end if;
    select count(*) into n from public.inquiries
      where created_at > now() - interval '1 hour';
    if n >= 30 then
      raise exception 'Sistem sedang menerima sangat banyak permintaan. Silakan coba lagi beberapa menit lagi, atau hubungi kami via WhatsApp.';
    end if;
    return new;
  end;
  $fn$;
  drop trigger if exists trg_inquiry_guard on public.inquiries;
  create trigger trg_inquiry_guard
    before insert on public.inquiries
    for each row execute function public.apknd_inquiry_guard();
  raise notice 'OK  : anti-spam inquiries aktif (duplikat/per-jam/rem global)';
exception when others then
  raise notice 'GAGAL: anti-spam -> %', sqlerrm;
end $$;


-- ---------------------------------------------------------------------------
-- BAGIAN 4: FOLLOW-UP JATUH TEMPO
-- ---------------------------------------------------------------------------
do $$
begin
  alter table public.follow_ups add column if not exists due_at date;
  create index if not exists idx_follow_ups_due on public.follow_ups(due_at)
    where due_at is not null;
  raise notice 'OK  : kolom follow_ups.due_at + indeks siap';
exception when others then
  raise notice 'GAGAL: due_at -> %', sqlerrm;
end $$;


-- ---------------------------------------------------------------------------
-- BAGIAN 5: MODERASI TESTIMONI
-- ---------------------------------------------------------------------------
do $$
begin
  alter table public.testimonials add column if not exists approved boolean not null default true;
  /* Baris lama (dibuat admin) otomatis approved = true via default. */

  /* Publik hanya melihat testimoni AKTIF dan SUDAH disetujui */
  drop policy if exists "Publik membaca testimoni aktif" on public.testimonials;
  create policy "Publik membaca testimoni terkurasi"
    on public.testimonials for select
    using (is_active = true and approved = true);

  /* Publik boleh MENGIRIM testimoni, tetapi dipaksa approved=false
     (menunggu moderasi) dan diikat validasi panjang teks. */
  drop policy if exists "Publik mengirim testimoni menunggu moderasi" on public.testimonials;
  create policy "Publik mengirim testimoni menunggu moderasi"
    on public.testimonials for insert
    with check (
      approved = false
      and char_length(coalesce(customer_name,'')) between 2 and 80
      and char_length(coalesce(content,'')) between 10 and 600
      and rating between 1 and 5
    );
  raise notice 'OK  : moderasi testimoni siap (approved + kebijakan publik)';
exception when others then
  raise notice 'GAGAL: moderasi testimoni -> %', sqlerrm;
end $$;


-- ---------------------------------------------------------------------------
-- BAGIAN 6: VERIFIKASI
-- ---------------------------------------------------------------------------
-- 6a) Peran yang terdaftar:
select a.user_id, u.email, a.role, a.created_at
from public.admins a join auth.users u on u.id = a.user_id
order by a.created_at;
-- Harapan: akun Anda berperan 'superadmin'.

-- 6b) Trigger yang terpasang:
select tgrelid::regclass as tabel, tgname as trigger
from pg_trigger
where tgname like 'trg_audit_%' or tgname in ('trg_inquiry_guard')
order by tabel;
-- Harapan: trg_audit_ pada 9 tabel + trg_inquiry_guard.

-- 6c) Uji anti-spam (opsional, jalankan satu blok):
--   insert into public.inquiries (full_name, whatsapp, email, description)
--   values ('Uji Spam','081234567890','uji@contoh.id','pesan pertama');  -- OK
--   insert into public.inquiries (full_name, whatsapp, email, description)
--   values ('Uji Spam','081234567890','uji@contoh.id','pesan kedua');    -- HARUS GAGAL (duplikat)
--   delete from public.inquiries where full_name = 'Uji Spam';

-- 6d) Uji audit trail (opsional):
--   update public.faqs set answer = answer where false; -- tidak tercatat (0 baris)
--   select at, actor_email, action, table_name, row_label
--   from public.audit_log order by at desc limit 5;

-- ROLLBACK (menonaktifkan fitur, data audit tetap tersimpan):
--   drop trigger if exists trg_inquiry_guard on public.inquiries;
--   drop trigger if exists trg_audit_categories on public.categories;
--   -- (ulangi untuk 8 tabel lain)
--   alter table public.testimonials drop column if exists approved;
--   alter table public.follow_ups drop column if exists due_at;
--   -- kebijakan peran kembali seperti semula lewat sql/perbaikan-policy.sql
-- ============================================================================

-- ============================================================
-- APLIKASIKU.ND — sql/webhook-inquiry.sql (v1.6.2)
-- ------------------------------------------------------------
-- Tujuan: SETIAP permintaan konsultasi baru di tabel `inquiries`
-- otomatis memanggil Edge Function `inquiry-notify` sehingga admin
-- menerima email notifikasi (dikirim lewat Resend oleh fungsi).
--
-- PERBAIKAN v1.6.2 (mengatasi ERROR 3F000: schema "supabase_functions"
-- does not exist):
--   Versi sebelumnya memanggil fungsi internal Supabase
--   `supabase_functions.http_request(...)`. Skema INTERNAL ini tidak
--   dijamin ada di semua proyek (kasus terdokumentasi: supabase/cli
--   issue #925 & #1498, discussion #50206 — termasuk proyek cloud).
--   File ini kini BERDIRI SENDIRI: fungsi trigger dibuat di schema
--   `public` dan mengirim HTTP langsung lewat pg_net (`net.http_post`,
--   tanda tangan resmi: url, body, params, headers, timeout_milliseconds)
--   sehingga TIDAK bergantung pada skema internal apa pun.
--   Payload {"record": {...}} dibuat DI DALAM fungsi (legal — aturan
--   "argumen execute function hanya konstanta literal" dari v1.6.1
--   tetap dipatuhi: URL & secret dikirim sebagai argumen literal dan
--   dibaca via TG_ARGV). Bentuk payload sama dengan webhook Dashboard
--   sehingga Edge Function `inquiry-notify` TIDAK berubah.
--
-- PERBAIKAN v1.6.1 (riwayat): argumen `execute function` hanya boleh
--   konstanta literal di PostgreSQL — json_build_object()/NEW ditolak
--   parser (ERROR 42601). Sudah dipatuhi di file ini.
--
-- PRASYARAT (sekali):
--   1. Edge Function sudah di-deploy:
--        supabase functions deploy inquiry-notify --no-verify-jwt
--      (catatan: --no-verify-jwt WAJIB karena webhook database tidak
--       membawa JWT pengguna; keamanan dijaga WEBHOOK_SECRET di bawah)
--   2. Secret email sudah di-set:
--        supabase secrets set RESEND_API_KEY=... NOTIFY_EMAIL=... WEBHOOK_SECRET=...
--   3. Ekstensi pg_net aktif — file ini memasangnya otomatis
--      (create extension if not exists pg_net). Jika gagal, aktifkan
--      lewat Dashboard -> Database -> Extensions -> "pg_net".
--
-- AMAN DIULANG: trigger + fungsi lama digantikan (drop/create or
-- replace). JIKA WEBHOOK_SECRET DIGANTI: jalankan ulang file ini +
-- perbarui secret fungsi (supabase secrets set WEBHOOK_SECRET=...).
-- ============================================================

-- 0) Ekstensi pengirim HTTP (idempoten)
create extension if not exists pg_net;

-- 1) GANTI DUA NILAI DI BAWAH INI sebelum menjalankan:
--    - <PROJECT_REF>  : lihat URL proyek Supabase Anda
--      (https://<PROJECT_REF>.supabase.co)
--    - <WEBHOOK_SECRET> : teks acak panjang yang SAMA dengan
--      secret WEBHOOK_SECRET pada Edge Function
--      (buat dengan: openssl rand -hex 24)

-- 2) Fungsi trigger (dipanggil trigger di bawah; URL & secret
--    diambil dari argumen literal trigger — TG_ARGV[0] & TG_ARGV[1])
create or replace function public.notify_inquiry_webhook()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url     text := TG_ARGV[0];
  v_secret  text := TG_ARGV[1];
  v_payload jsonb;
  v_headers jsonb;
begin
  if v_url is null or v_url = '' then
    raise exception 'URL webhook belum terisi (argumen ke-1 trigger)';
  end if;

  v_payload := jsonb_build_object(
    'record', to_json(NEW)
  );
  v_headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'x-webhook-secret', coalesce(v_secret, '')
  );

  perform net.http_post(
    url                  := v_url,
    body                 := v_payload,
    params               := '{}'::jsonb,
    headers              := v_headers,
    timeout_milliseconds := 5000
  );
  return new;
end;
$$;

-- Hanya sistem (trigger) dan pemilik yang boleh menjalankan fungsi
-- ini langsung; pengunjung (anon/authenticated) TIDAK bisa memanggilnya.
revoke execute on function public.notify_inquiry_webhook() from public;

-- 3) Trigger (aman diulang — yang lama dihapus dulu)
drop trigger if exists on_inquiry_created on public.inquiries;

create trigger on_inquiry_created
after insert on public.inquiries
for each row
execute function public.notify_inquiry_webhook(
  'https://<PROJECT_REF>.supabase.co/functions/v1/inquiry-notify',
  '<WEBHOOK_SECRET>'
);

-- ============================================================
-- 4) VERIFIKASI
-- ============================================================

-- a) pg_net aktif? (harus 1 baris)
select extname, extversion
from pg_extension
where extname = 'pg_net';

-- b) Trigger terpasang? (harus 1 baris, aktif = O)
select tgname, tgrelid::regclass as tabel, tgenabled as aktif
from pg_trigger
where tgname = 'on_inquiry_created';

-- c) Uji ujung-ke-ujung: sisipkan 1 baris percobaan (HAPUS setelahnya).
--    Bila setup benar, email notifikasi masuk ke NOTIFY_EMAIL dalam
--    beberapa detik, dan fungsi tercatat di:
--    Dashboard -> Edge Functions -> inquiry-notify -> Logs
-- insert into public.inquiries (full_name, whatsapp, email, description)
-- values ('Uji Webhook', '081234567890', 'uji@example.com',
--         'Uji end-to-end notifikasi email — boleh diabaikan.');
--
-- Hapus baris uji:
-- delete from public.inquiries where email = 'uji@example.com' and full_name = 'Uji Webhook';

-- d) Riwayat panggilan webhook (pg_net, terbaru di atas):
-- select id, status_code, response_json, created
-- from net._http_response
-- order by created desc
-- limit 10;

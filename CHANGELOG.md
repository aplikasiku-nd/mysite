# Changelog — Aplikasiku.nd

Semua perubahan penting pada proyek ini didokumentasikan di file ini.

Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/)
dan penomoran [Semantic Versioning](https://semver.org/lang/id/) —
`MAJOR.MINOR.PATCH`:

- **MAJOR** — perubahan yang merusak kompatibilitas (mis. skema database lama tidak didukung),
- **MINOR** — fitur baru yang tidak merusak apa pun (mis. modul baru),
- **PATCH** — perbaikan bug tanpa fitur baru.

Aturan praktis: setiap kali mengubah kode, catat di sini, naikkan `?v=` pada
file HTML terkait dan angka `CACHE` di `sw.js`, lalu push. Alur lengkap:
`docs/ALUR-UPDATE.md`.

## [Unreleased]
Belum ada — perubahan berikutnya dicatat di sini sebelum dirilis.

## [1.6.2] — 2026-12-13 — SQL Webhook Berdiri Sendiri

### Diperbaiki
- **Menjalankan `sql/webhook-inquiry.sql` (v1.6.1) memunculkan
  `ERROR: 3F000: schema "supabase_functions" does not exist`.** Skema
  INTERNAL `supabase_functions` (rumah `http_request`) ternyata tidak
  dijamin ada di semua proyek Supabase — kasus terdokumentasi resmi
  (supabase/cli issue #925 & #1498, discussion #50206). Perbaikan:
  file SQL kini **berdiri sendiri tanpa skema internal** — fungsi
  trigger baru `public.notify_inquiry_webhook()` (security definer)
  menyusun payload `{"record": {...}}` di dalam tubuh fungsi dan
  mengirimnya langsung lewat **pg_net** `net.http_post` (tanda tangan
  resmi: `url, body, params, headers, timeout_milliseconds`). URL dan
  `x-webhook-secret` tetap sebagai argumen literal trigger (dibaca via
  `TG_ARGV`) — cara edit file tidak berubah. Bentuk payload identik
  dengan webhook Dashboard sehingga Edge Function `inquiry-notify`
  TIDAK perlu diubah. `revoke execute` mencegah pengunjung memanggil
  fungsi pemicu secara langsung. Diuji pada PostgreSQL sungguhan tanpa
  schema `supabase_functions`: v1.6.1 mereproduksi 3F000 yang sama;
  v1.6.2 sukses penuh, insert oleh role anon memicu POST dengan
  payload & header benar, pemanggilan langsung ditolak 42501.
  Jalankan ulang file di Supabase SQL Editor (aman diulang).

## [1.6.1] — 2026-12-13 — Perbaikan SQL Webhook

### Diperbaiki
- **`sql/webhook-inquiry.sql` gagal dijalankan** dengan
  `ERROR: 42601: syntax error at or near "("` pada baris
  `json_build_object(`. Penyebab: argumen
  `CREATE TRIGGER ... EXECUTE FUNCTION` di PostgreSQL hanya boleh
  **konstanta literal** — pemanggilan `json_build_object()` dan
  `row_to_json(NEW)` di posisi itu ditolak parser. Perbaikan: trigger
  ditulis ulang dalam bentuk baku Database Webhooks (identik dengan SQL
  yang dihasilkan Supabase Dashboard) — header `x-webhook-secret`
  berpindah ke argumen ke-3 (string JSON `headers`), dan payload
  `{type, table, schema, record, old_record}` TIDAK perlu dibuat manual
  karena `supabase_functions.http_request` menyusunnya sendiri dari
  baris pemicu (`body.record` di Edge Function tetap benar).
  Diuji ujung-ke-ujung pada PostgreSQL sungguhan: file lama
  mereproduksi error 42601 yang sama, file baru sukses dan payload
  webhook benar. Jalankan ulang file ini di Supabase SQL Editor
  (aman diulang).

## [1.6.0] — 2026-12-13 — Notifikasi Email & Anti-Spam

### Ditambah
- **Notifikasi email inquiry** (fitur bisnis nilai tertinggi): Edge Function
  `supabase/functions/inquiry-notify/index.ts` (Deno + Resend) mengirim email
  bergaya merek ke admin SETIAP permintaan konsultasi baru — dipicu trigger
  database `sql/webhook-inquiry.sql` (pg_net), berjalan di server sehingga
  tidak dapat dilewati pengunjung. Secret (`RESEND_API_KEY`, `NOTIFY_EMAIL`,
  `WEBHOOK_SECRET`, `TURNSTILE_SECRET_KEY`, `FROM_EMAIL`, `SITE_URL`)
  disimpan via `supabase secrets set` — tidak pernah menyentuh kode
  frontend.
- **Anti-spam formulir kontak TIGA lapis**: (1) honeypot tersembunyi
  (klien + dicek ulang di server) — bot yang mengisi kolom `#f-website`
  mendapat halaman sukses palsu tanpa data tersimpan; (2) **Cloudflare
  Turnstile** — widget dirender otomatis hanya bila `TURNSTILE_SITE_KEY`
  di `config.js` diisi; tanpa sitekey formulir berjalan normal tanpa error
  console; (3) **verifikasi token DI SERVER** — fungsi yang sama (mode
  `submit`) memverifikasi token ke endpoint siteverify Cloudflare sebelum
  insert dengan service role; bot yang memanggil REST langsung ditolak 400.
  Jalur cadangan insert anon aktif hanya saat fungsi belum di-deploy
  (404/gagal jaringan) — kegagalan validasi/verifikasi 4xx TIDAK
  di-fallback. Kirim ulang gagal selalu `turnstile.reset()`.
- `sql/opsional-kunci-inquiry.sql` (opsional): setelah fungsi terbukti,
  menutup policy insert anon pada `inquiries` agar pintu masuk inquiry
  menjadi Edge Function tunggal.
- **Panduan arsitektur domain** (PANDUAN Bagian 14): `aplikasikund.com`
  sebagai domain utama katalog, aplikasi produk sebagai subdomain —
  langkah Cloudflare Pages custom domain, penunjukan link demo katalog,
  SEO per subdomain, dan catatan bahwa satu widget Turnstile hostname root
  otomatis mencakup semua subdomain.
- Uji Playwright ke-7: formulir kontak dapat dikirim pada Mode Demo.

### Diperbaiki
- **Ditemukan di produksi saat pengujian v1.6**: policy INSERT peran anon
  pada tabel `inquiries` hilang / tidak mencakup peran anon — formulir
  kontak produksi (v1.5 maupun jalur cadangan v1.6) gagal kirim dengan
  42501 RLS violation. Perbaikan: `sql/perbaikan-inquiry.sql` (diagnostik
  + pasang ulang policy eksplisit `to anon, authenticated`) — WAJIB
  dijalankan di Supabase SQL Editor.
- `sitemap.xml` memakai domain final `aplikasikund.com` dengan URL bersih
  tanpa `.html` (konsisten dengan Pretty URLs Cloudflare Pages — semua URL
  diverifikasi 200); `robots.txt` ikut diperbarui + `Disallow` versi bersih.

### Diubah
- Versi aset `?v=1.6`, cache PWA `aplikasiku-nd-v1.6`, header modul JS
  `(v1.6)`.

## [1.5.0] — 2026-12-13 — Standardisasi Struktur Kode (Tingkat 2)

### Ditambah
- **Modularisasi JavaScript**: `app.js` (996 baris, 2 IIFE) dipecah menjadi
  `core.js` (komponen inti) + `main.js` (bootstrap) + 7 modul halaman
  (`page-home`, `page-katalog`, `page-detail`, `page-demo`, `page-kontak`,
  `page-blog`, `page-login`); `admin.js` (1.121 baris) dipecah menjadi
  `admin-core`, `admin-dashboard`, `admin-apps`, `admin-prospek`,
  `admin-konten`, `admin-settings` + bootstrap. Semua modul berbagi data
  lewat **namespace eksplisit `window.APND`** — pola "fungsi menghilang
  antar-IIFE" tidak mungkin terulang. Format modul klasik (bukan ES
  modules) sengaja dipilih agar **Mode Demo tetap bisa dibuka langsung
  dari file tanpa server**.
- **Validator terpusat** `APND.admin.validators.validateApp` — jalur
  TAMBAH dan EDIT aplikasi kini berbagi aturan validasi + normalisasi
  tipe data yang sama.
- Uji Playwright baru `tests/admin.spec.js`: login demo → edit aplikasi →
  simpan → verifikasi perubahan muncul di katalog.

### Diperbaiki
- **Tabrakan ID `#f-demo`** pada form aplikasi (input "Link Demo" vs
  checkbox "Tandai Data Contoh" memakai ID sama) — `querySelector`
  selalu mengambil input URL sehingga `.checked` undefined; checkbox
  kini `#f-demo-flag`.

### Diubah
- Setiap halaman hanya memuat modul yang ia perlukan (mis. beranda:
  `core.js` + `page-home.js` + `main.js` — bukan seluruh logika).
- `js/app.js` dihapus (digantikan modul di atas); versi aset `?v=1.5`,
  cache PWA `aplikasiku-nd-v1.5`.

## [1.4.0] — 2026-12-13 — Kepatuhan Standar

### Ditambah
- **Kebijakan Privasi** (`kebijakan-privasi.html`) + kotak persetujuan wajib
  pada formulir kontak + tautan privasi di footer seluruh halaman dan sitemap
  (standar PDP-001, UU PDP No. 27/2022).
- **PWA**: `manifest.webmanifest`, ikon 192/512 + maskable (dari logo resmi),
  service worker `sw.js` (cache statis, halaman offline, fallback 404),
  registrasi otomatis di `app.js`, meta `theme-color` + `apple-touch-icon`
  (standar PWA-001).
- **CI GitHub Actions** (`.github/workflows/ci.yml`): `node --check` semua JS +
  uji browser Playwright (beranda, katalog, detail, privasi, 404) pada setiap
  push/pull request (standar QA-001).
- **Backup & DR**: `tools/backup-supabase.sh` (ekspor CSV via REST API),
  `sql/retensi-data.sql` (pembersihan data > 24 bulan), dokumentasi
  `docs/DR-BCP.md` (standar BCP-001).
- **`404.html`** bergaya untuk GitHub Pages & Cloudflare Pages.
- **`_headers`** Cloudflare Pages: header keamanan (nosniff, Referrer-Policy,
  Permissions-Policy) + Cache-Control aset.
- **`LICENSE`** (hak cipta proprietary) + atribusi komponen pihak ketiga di
  README (standar LIC-001).
- **`.editorconfig`** dan `package.json` + `playwright.config.js` + `tests/e2e.spec.js`.
- Bagian "Jadwal Perawatan" dan "Kepatuhan Standar" di README serta
  Bagian 10 (Kepatuhan) di PANDUAN-LENGKAP (standar MNT-001, DOC-001).

### Diubah
- Versi aset lokal `?v=1.3` menjadi `?v=1.4` di seluruh halaman.
- CDN `@supabase/supabase-js@2` (mengambang) dikunci ke `@2.120.0`.

## [1.3.0] — 2026-12-13 — Responsif & Perbaikan Demo

### Diperbaiki
- Halaman detail gagal muncul saat diklik: fungsi `embedVideoUrl` tidak
  terlihat antar-IIFE — kini diekspor via `window.__UI`.
- Demo macet di "Memuat data..." karena iframe sandbox memblokir
  localStorage: sandbox diberi `allow-same-origin` + jaring pengaman
  penyimpanan RAM (tidak aktif bila penyimpanan normal).

### Ditambah
- Lapisan responsif menyeluruh (breakpoint 1200/1024/820/680/480/380px,
  `100dvh` untuk viewer demo, pencegahan zoom iOS, `prefers-reduced-motion`,
  dukungan landscape pendek) — nol scroll horizontal di 10 halaman @390px.
- Cache-busting `?v=` pada semua aset lokal + bagian "Pembaruan sampai ke
  publik — dua jalur" di PANDUAN-LENGKAP.

## [1.2.0] — 2026-12-07 — Demo Terpasang

### Ditambah
- Unggah demo (1 file index.html per aplikasi) dari panel admin; penyimpanan
  tabel `app_demos` tanpa tautan berkas langsung.
- Halaman penampil `demo.html` dengan iframe sandbox terisolasi.
- Tombol Unduh Demo opsional (sakelar per aplikasi, unduhan via Blob).
- Trigger sinkronisasi bendera `has_demo` / `demo_allow_download`.
- `sql/perbaikan-policy.sql` (RLS v2) dan `sql/tambah-demo.sql`.

## [1.1.0] — Modul Pengaturan

### Ditambah
- Modul Pengaturan admin: identitas situs, unggah logo/favicon/OG image ke
  Storage, 6 preset + warna tema kustom (CSS variables), gaya navbar,
  koneksi Supabase dari panel, kontak & media sosial, SEO.

## [1.0.0] — Rilis Awal

### Ditambah
- 11 halaman statis (beranda, katalog, kategori, detail, layanan, tentang,
  kontak, blog, demo, login, admin) + integrasi Supabase (Auth, Database,
  Storage) dengan fallback data demo tanpa koneksi.
- Katalog dengan pencarian/filter/urutkan/grid-list, halaman detail lengkap,
  formulir kontak ke tabel `inquiries`, dashboard admin CRUD.

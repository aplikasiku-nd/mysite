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

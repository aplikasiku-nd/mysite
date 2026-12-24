# Aplikasiku.nd — Katalog & Pengembangan Aplikasi Digital

Website katalog aplikasi digital (bisnis, sekolah, yayasan, organisasi)
dengan **dashboard admin lengkap**, dibangun sebagai situs statis + Supabase:
ringan, cepat, tanpa server yang harus diurus, tetapi memiliki database
sungguhan, autentikasi, storage, dan proteksi RLS.

**Tagline:** Kerja Jadi Lebih Mudah.

---

## Fitur Utama

| Area | Kemampuan |
|---|---|
| Publik | Beranda, katalog dengan pencarian/filter/urutkan, halaman kategori, detail aplikasi (galeri, video embed, demo), blog, layanan, tentang, kontak |
| Demo | Demo aplikasi dijalankan langsung dari website di iframe sandbox — tanpa tautan file yang bisa disebar; unduhan dikendalikan admin |
| Admin | Dashboard statistik, **pusat notifikasi (lonceng + badge realtime)**, **ringkasan bulanan otomatis + ekspor CSV**, manajemen aplikasi & kategori (**v1.11: view "Lihat Aplikasi" per kategori**), prospek/follow-up (CRM ringan), konten beranda, testimoni, FAQ, blog, pengaturan website (logo, warna, SEO, kontak) |
| Statistik jujur | Angka beranda (Total Aplikasi, Kategori, Proyek Selesai, Total Dilihat) dihitung OTOMATIS dari katalog nyata — tanpa angka manual tanpa bukti (v1.11) |
| Data | Supabase (Postgres + Auth + Storage + RLS). Tanpa Supabase → **Mode Demo** otomatis (localStorage) untuk mencoba seluruh alur |
| Anti-spam | Honeypot + Cloudflare Turnstile (verifikasi di Edge Function) |
| Standar | PWA (installable + offline), header keamanan, SEO per-halaman, JSON-LD, aksesibilitas (skip-link, aria-live, focus trap), halaman privasi & syarat-ketentuan |

## Struktur Berkas

```
aplikasiku-nd/
├─ index.html            Beranda
├─ katalog.html          Katalog + pencarian & filter
├─ kategori.html         Halaman kategori
├─ layanan.html          Layanan pengembangan
├─ tentang.html          Profil
├─ kontak.html           Formulir pemesanan (Turnstile + persetujuan PDP)
├─ blog.html             Daftar artikel
├─ detail.html           Detail aplikasi (?id=<slug>)
├─ demo.html             Viewer demo (iframe sandbox)
├─ login.html            Login admin
├─ admin.html            Dashboard admin
├─ kebijakan-privasi.html / syarat-ketentuan.html
├─ 404.html              Halaman tidak ditemukan
├─ offline.html          Halaman offline (PWA — tampil saat koneksi putus)
├─ manifest.webmanifest  Identitas PWA
├─ sw.js                 Service worker (cache + offline)
├─ _headers              Header keamanan (Cloudflare Pages)
├─ vercel.json           Rewrite URL + header keamanan (Vercel)
├─ sitemap.xml / robots.txt
├─ css/style.css         Seluruh tampilan (desain system, tema)
├─ js/
│  ├─ config.js          KONFIGURASI (Supabase URL + anon key, WA, Turnstile)
│  ├─ supabase.js        Lapisan data: satu API, dua backend (demo/supabase)
│  ├─ demo-data.js       Data contoh Mode Demo
│  ├─ core.js            Komponen inti UI (namespace window.APND)
│  ├─ main.js            Bootstrap halaman publik + PWA + UX
│  ├─ page-*.js          Logika per halaman publik
│  ├─ admin-core.js       Fondasi dashboard: menu, routing, validator, helper ekspor
│  ├─ admin-dashboard.js  Dashboard: statistik, grafik realtime, panel notifikasi
│  ├─ admin-notifikasi.js Pusat notifikasi (lonceng, badge, dropdown, toast realtime)
│  ├─ admin-ringkasan.js  Ringkasan bulanan otomatis + ekspor CSV
│  ├─ admin-apps.js       Manajemen aplikasi
│  ├─ admin-prospek.js    Manajemen prospek
│  ├─ admin-konten.js     Konten (hero/CTA/testimoni/FAQ) + blog
│  └─ admin-settings.js   Pengaturan website (5 tab) + cadangan JSON
├─ sql/                  Skema & utilitas database (Supabase SQL Editor)
└─ docs/                 PANDUAN-LENGKAP.md, ALUR-UPDATE.md
```

## Mulai Cepat

1. **Coba tanpa database** — buka `index.html` lewat hosting statis apa pun;
   situs berjalan **Mode Demo** (login admin: lihat `js/config.js`).
2. **Hubungkan Supabase** — ikuti `docs/PANDUAN-LENGKAP.md` Bagian 1–5:
   buat project → jalankan `sql/supabase-schema.sql` → isi
   `SUPABASE_URL` + `SUPABASE_ANON_KEY` di `js/config.js` → buat user admin.
3. **Deploy** — push ke GitHub, hubungkan ke Cloudflare Pages atau Vercel
   (statis, tanpa build). Rincian: `docs/PANDUAN-LENGKAP.md` Bagian 6.

## Pembaruan Versi

Semua perubahan dicatat di `CHANGELOG.md`. Saat mengubah kode:

1. Naikkan `?v=` pada file HTML yang memuat aset yang berubah.
2. Naikkan `CACHE` dan sesuaikan `PRECACHE` di `sw.js`.
3. Ikuti alur lengkap di `docs/ALUR-UPDATE.md`.

## Keamanan

- Hanya **anon key** di frontend; `service_role` tidak pernah masuk kode.
- RLS aktif di semua tabel — pengunjung hanya bisa membaca katalog dan
  menambah baris prospek melalui formulir.
- Kredensial diatur di `js/config.js`; kunci bawaan proyek ini adalah
  kunci publik anon yang aman untuk repo publik.

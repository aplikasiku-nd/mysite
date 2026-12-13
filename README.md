# APLIKASIKU.ND — Website Katalog Aplikasi Digital

**Tagline:** Kerja Jadi Lebih Mudah

Website katalog, showcase, dan pemasaran aplikasi digital untuk bisnis, lembaga, sekolah, dan organisasi. Dibangun dengan **HTML5 + CSS3 + JavaScript (ES6)** murni, terintegrasi **Supabase** (Database, Auth, Storage) — siap di-deploy ke **GitHub Pages / Cloudflare Pages / Vercel**.

---

## Fitur Utama

| Area | Fitur |
|---|---|
| Beranda | Hero + ilustrasi dashboard, statistik dinamis (animasi hitung), aplikasi unggulan, keunggulan, testimoni, CTA |
| Katalog | Pencarian nama, filter kategori & status, urutkan (terbaru/populer/A-Z), tampilan grid & list, load more, skeleton, empty state |
| Detail Aplikasi | Deskripsi, latar belakang, manfaat, fitur lengkap, screenshot (lightbox), video demo, teknologi, harga, status, target pengguna, link demo/aplikasi, rekomendasi aplikasi lain, Schema.org SoftwareApplication |
| **Demo Terpasang (v1.2)** | Unggah **1 file index.html per aplikasi** dari admin; pengunjung mencoba lewat halaman `demo.html` (iframe sandbox, origin terpisah). Konten disimpan di tabel `app_demos` — **tanpa tautan file langsung**; tombol **Unduh Demo** hanya muncul bila admin mengizinkan (sakelar per aplikasi; unduhan via Blob). Bendera `has_demo`/`demo_allow_download` disinkronkan trigger |
| Kategori | Segmentasi pengguna (Pendidikan, Bisnis, Yayasan & Organisasi, Umum) + grid kategori dari database |
| Layanan | 8 layanan lengkap dengan manfaat + alur kerja 6 langkah |
| Kontak | Formulir pemesanan lengkap (tersimpan ke tabel `inquiries`), lanjut via WhatsApp otomatis, FAQ dinamis |
| Blog | Daftar artikel + halaman baca (tabel `posts`) |
| WhatsApp | Tombol mengambang + pesan otomatis per aplikasi + pesan dari isi formulir |
| Admin | Login Supabase Auth; dashboard statistik; CRUD aplikasi (upload thumbnail/screenshot ke Storage), kategori, prospek (status + follow-up), konten (hero/CTA/testimoni/FAQ), artikel; **Modul Pengaturan lengkap**: upload logo/favicon/OG image ke Storage, nama & tagline, 6 preset + kustom warna tema (CSS variables, langsung terlihat), gaya navbar, **koneksi Supabase dari panel** (uji koneksi + override per-browser), kontak & media sosial (termasuk LinkedIn), SEO & statistik |
| SEO | Meta title/description, Open Graph, sitemap.xml, robots.txt, JSON-LD, URL slug, alt text |
| Keamanan | RLS di semua tabel, hanya anon key di frontend, validasi input, pesan error aman |
| **Responsif (v1.3)** | Tampilan rapi & elegan di semua perangkat — komputer, laptop, tablet, HP — lewat breakpoint bertahap (1200/1024/820/680/480/380px), viewer demo menyesuaikan tinggi layar (`100dvh`), mencegah zoom iOS saat input, dukungan layar landscape pendek & `prefers-reduced-motion`, tabel admin bisa digeser samping, nol scroll horizontal di 10 halaman pada layar 390px |
| **PWA (v1.4)** | `manifest.webmanifest` + ikon 192/512/maskable, service worker (`sw.js`) dengan cache statis & halaman offline — situs dapat **dipasang di layar utama HP** dan tetap terbuka saat koneksi putus |
| **Notifikasi Email (v1.6)** | Edge Function `inquiry-notify` (Supabase + Resend): setiap permintaan konsultasi baru langsung masuk email admin — dipicu trigger database, tidak bisa dilewati. Setup: `docs/PANDUAN-LENGKAP.md` Bagian 13 |
| **Anti-Spam (v1.6)** | Formulir kontak TIGA lapis: honeypot (klien + server) + Cloudflare Turnstile (sitekey di `config.js`) + verifikasi token DI SERVER via Edge Function (siteverify) — tanpa sitekey formulir tetap berjalan normal |
| **Arsitektur Domain (v1.6)** | `aplikasikund.com` = domain utama katalog APLIKASIKU.ND; tiap aplikasi produk menjadi subdomain (`nama-aplikasi.aplikasikund.com`) — panduan: `docs/PANDUAN-LENGKAP.md` Bagian 14 |
| **Kepatuhan (v1.4)** | Kebijakan Privasi (UU PDP 27/2022) + kotak persetujuan formulir, halaman 404, `_headers` Cloudflare (keamanan + cache), LICENSE, CI GitHub Actions (cek sintaks + uji browser Playwright), skrip backup mingguan + dokumen DR (`docs/DR-BCP.md`), retensi data 24 bulan (`sql/retensi-data.sql`) |

## Struktur Folder

```
aplikasiku-nd/
├── index.html            # Beranda
├── katalog.html          # Katalog aplikasi (cari, filter, urutkan)
├── detail.html           # Detail aplikasi (?id=<slug>)
├── kategori.html         # Kategori & segmentasi pengguna
├── layanan.html          # Layanan pembuatan aplikasi
├── tentang.html          # Tentang kami
├── kontak.html           # Kontak + formulir pemesanan (kotak persetujuan privasi) + FAQ
├── kebijakan-privasi.html # Kebijakan Privasi (UU PDP No. 27/2022)
├── 404.html              # Halaman error otomatis GitHub Pages / Cloudflare
├── blog.html             # Artikel edukasi (?slug= untuk baca)
├── login.html            # Login admin
├── admin.html            # Dashboard admin
├── demo.html             # Viewer demo aplikasi (iframe sandbox) (?app=<id>)
├── css/
│   └── style.css         # Design system lengkap (navy + electric blue)
├── js/
│   ├── config.js         # KONFIGURASI: Supabase URL & anon key  <-- ISI DI SINI
│   ├── demo-data.js      # Data contoh untuk Mode Demo
│   ├── supabase.js       # Data layer: mode Demo & mode Supabase (satu pintu window.DB/Auth)
│   ├── core.js           # Komponen inti UI publik (namespace window.APND)
│   ├── main.js           # Bootstrap halaman publik + registrasi PWA
│   ├── page-home.js      # Logika beranda
│   ├── page-katalog.js   # Logika katalog + kategori
│   ├── page-detail.js    # Logika detail aplikasi
│   ├── page-demo.js      # Logika viewer demo
│   ├── page-kontak.js    # Logika kontak + persetujuan privasi
│   ├── page-blog.js      # Logika blog
│   ├── page-login.js     # Logika login admin
│   ├── admin-core.js     # Fondasi admin: komponen, routing, VALIDATOR TERPUSAT
│   ├── admin-dashboard.js# Admin: dashboard + kategori
│   ├── admin-apps.js     # Admin: manajemen aplikasi
│   ├── admin-prospek.js  # Admin: manajemen prospek
│   ├── admin-konten.js   # Admin: konten (hero/CTA/testimoni/FAQ) + blog
│   ├── admin-settings.js # Admin: pengaturan website (5 tab)
│   └── admin.js          # Bootstrap admin (memanggil APND.admin.start)
├── sql/
│   ├── supabase-schema.sql  # SQL lengkap: tabel, RLS, storage, seed data
│   ├── tambah-demo.sql      # Upgrade database lama: tabel app_demos (fitur demo)
│   ├── perbaikan-policy.sql # Perbaikan kebijakan RLS (aman diulang, laporan OK/GAGAL)
│   ├── cek-storage.sql      # Diagnostik bucket/policy/admin + alat perbaikan
│   ├── retensi-data.sql     # Penghapusan inquiries > 24 bulan (Kebijakan Privasi)
│   ├── perbaikan-inquiry.sql # Pasang ulang policy INSERT inquiries (v1.6, SEGERA)
│   ├── opsional-kunci-inquiry.sql # Tutup jalur insert anon setelah Edge Function terbukti (v1.6)
│   └── webhook-inquiry.sql  # Trigger DB -> Edge Function notifikasi email (v1.6.2, via pg_net)
├── tools/
│   └── backup-supabase.sh   # Ekspor CSV tabel Supabase (backup mingguan)
├── tests/
│   ├── e2e.spec.js          # Uji browser Playwright (7 skenario inti)
│   └── admin.spec.js        # Uji admin demo: edit tersimpan + validator (v1.6)
├── .github/workflows/ci.yml # CI: node --check + uji browser tiap push
├── manifest.webmanifest     # Metadata PWA (nama, ikon, warna tema)
├── sw.js                    # Service worker (cache offline, versi ikut CHANGELOG)
├── _headers                 # Header keamanan & cache (Cloudflare Pages)
├── .editorconfig            # Gaya penulisan konsisten antar editor
├── package.json             # Skrip uji & lint (devDependency: @playwright/test)
├── CHANGELOG.md             # Riwayat versi (Keep a Changelog + SemVer)
├── LICENSE                  # Hak cipta & lisensi penggunaan
├── docs/
│   ├── PANDUAN-LENGKAP.md   # Panduan Supabase, deploy, admin, pengelolaan
│   ├── ALUR-UPDATE.md       # Alur update rutin: data via panel, kode via GitHub, checklist verifikasi
│   └── DR-BCP.md            # Backup & Disaster Recovery (jadwal, restore, log uji)
├── supabase/
│   └── functions/
│       └── inquiry-notify/  # Edge Function notifikasi email inquiry (Deno + Resend, v1.6)
├── assets/img/           # Logo, favicon, og-image, ikon PWA, thumbnail & screenshot contoh
├── robots.txt
├── sitemap.xml
└── vercel.json           # Rewrites URL ramah SEO (opsional)
```

## Mulai Cepat (3 Langkah)

1. **Mode Demo (tanpa server)** — buka `index.html` di browser. Semua halaman berjalan dengan data contoh di localStorage. Login admin demo: `admin@aplikasiku.nd` / `demo1234`.
2. **Hubungkan Supabase** — buat project di [supabase.com](https://supabase.com), jalankan `sql/supabase-schema.sql` di SQL Editor, lalu isi `SUPABASE_URL` dan `SUPABASE_ANON_KEY` di `js/config.js` — atau lebih cepat: login admin > **Pengaturan Website > tab Koneksi Supabase** (uji koneksi + hubungkan tanpa edit file). Panduan lengkap: `docs/PANDUAN-LENGKAP.md`.
3. **Deploy** — push ke GitHub, import ke Vercel. Panduan: `docs/PANDUAN-LENGKAP.md` Bagian 6.

> **Catatan Mode Demo:** seluruh CRUD (termasuk dashboard admin) berfungsi penuh di browser — cocok untuk mencoba sebelum Supabase dihubungkan. File upload terbatas 400KB pada mode ini.

## Keamanan

- Frontend hanya memakai **anon/publishable key** — **jangan pernah** menaruh `service_role` key di file manapun (kunci itu hanya dibaca skrip backup dari variabel lingkungan).
- Semua tabel dilindungi **Row Level Security**: pengunjung hanya bisa membaca data publik dan mengirim inquiry; mengelola katalog hanya bisa akun yang terdaftar di tabel `admins`.
- User **pertama** yang dibuat di Supabase Auth otomatis menjadi admin (trigger `handle_new_user`).
- Header keamanan tambahan via `_headers` pada Cloudflare Pages: `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`.
- Data pribadi pengunjung ditangani sesuai `kebijakan-privasi.html` (persetujuan eksplisit, retensi 24 bulan, hak akses/koreksi/penghapusan).

## Modul Pengaturan (v1.1)

Dashboard Admin > **Pengaturan Website** kini memiliki 5 tab:

1. **Identitas & Logo** — nama website, tagline, teks footer, pratinjau navbar, serta upload **logo utama, logo putih (footer), favicon, dan gambar Open Graph** langsung ke Supabase Storage (folder `brand/`). Pada Mode Demo, gambar disimpan sebagai data URL (maks 400KB).
2. **Tampilan & Warna** — 6 preset warna (Electric Blue, Indigo, Teal, Hijau, Oranye, Maroon), pemilih warna kustom, warna hover otomatis/manual, gaya navbar (terang/gelap), dan pratinjau langsung. Warna diterapkan lewat CSS variables sehingga seluruh halaman ikut berubah.
3. **Koneksi Supabase** — isi Project URL & anon key dari panel, **uji koneksi** (cek tabel + bucket storage), simpan & hubungkan (reload otomatis), atau putuskan kembali ke Mode Demo. Koneksi dari panel bersifat per-browser; untuk produksi permanen tetap isi `js/config.js`.
4. **Kontak & Sosial** — WhatsApp, email, jam operasional, alamat, Instagram, Facebook, LinkedIn, TikTok, YouTube.
5. **SEO & Statistik** — SEO title, meta description, domain produksi (canonical/OG), angka statistik beranda.

Semua nilai disimpan di tabel `website_settings`; mengosongkan nilai logo/tema mengembalikan aset bawaan.

---

## Mulai Cepat QA (v1.4)

Uji otomatis berjalan di CI pada setiap push. Menjalankan di komputer sendiri:

```bash
npm install
npx playwright install chromium
npx playwright test        # 7 uji: beranda, katalog, detail, privasi, 404, persetujuan, kirim kontak
npm run lint               # node --check semua file JS
```

## Jadwal Perawatan (MNT-001)

| Kapan | Yang dilakukan | Alat/dokumen |
|---|---|---|
| **Mingguan (Jumat)** | Backup database: `bash tools/backup-supabase.sh` (dengan env kredensial) + simpan hasil di tempat lain | `docs/DR-BCP.md` Bagian 3.1 |
| **Bulanan** | Unduh folder Storage yang berubah + jalankan `sql/retensi-data.sql` (retensi 24 bulan) | `docs/DR-BCP.md` Bagian 3.2 |
| **Bulanan** | Cek pembaruan `@supabase/supabase-js`: kalau ada versi minor baru, ubah pin di semua HTML + catat di CHANGELOG + naikkan `?v=` | `CHANGELOG.md`, `docs/ALUR-UPDATE.md` |
| **Kuartalan** | Uji restore 1 tabel CSV + isi log uji di DR-BCP; review anggota tabel `admins` | `docs/DR-BCP.md` Bagian 3.3 |
| **Kuartalan** | Buka tab **Actions** GitHub: pastikan CI hijau; baca ulang laporan error pengguna | `.github/workflows/ci.yml` |
| **Tahunan** | Review Kebijakan Privasi (ubah tanggal di halaman) + lisensi pihak ketiga | `kebijakan-privasi.html`, README bagian bawah |

## Lisensi & Atribusi Pihak Ketiga (LIC-001)

Kode & aset khusus proyek ini: hak cipta Aplikasiku.nd — lihat file `LICENSE`
(lisensi proprietary; dapat diganti ke MIT bila suatu saat ingin open-source).

| Komponen | Dipakai untuk | Lisensi | Sumber |
|---|---|---|---|
| Font Awesome 6.5.2 (Free) | Ikon antarmuka | CC BY 4.0 (ikon) / MIT-OFL (font CSS) | cdnjs.cloudflare.com |
| Inter | Font isi | SIL Open Font License 1.1 | fonts.google.com/specimen/Inter |
| Plus Jakarta Sans | Font judul | SIL Open Font License 1.1 | fonts.google.com/specimen/Plus+Jakarta+Sans |
| @supabase/supabase-js 2.120.0 | Klien Supabase | MIT | github.com/supabase/supabase-js |
| Platform Supabase | Database/Auth/Storage | Apache-2.0 (self-host) / layanan komersial | supabase.com |
| Playwright | Uji otomatis (dev saja, tidak ikut deploy) | Apache-2.0 | playwright.dev |

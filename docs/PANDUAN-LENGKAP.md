# PANDUAN LENGKAP — APLIKASIKU.ND

Panduan operasional dari nol sampai website live dan dikelola sehari-hari.

**Daftar Bagian**

1. Membuat Project Supabase
2. Menjalankan SQL Skema
3. Mengatur URL & API Key
4. Konfigurasi Storage
5. Login Admin (Auth)
6. Deploy ke GitHub & Vercel
7. Menambahkan Aplikasi Baru
8. Pengelolaan Website Harian
9. Mode Demo
10. Keamanan & Pemeliharaan

---

## 1. Membuat Project Supabase

1. Buka <https://supabase.com> → **Sign in** (bisa pakai akun GitHub).
2. Klik **New Project**.
3. Isi:
   - **Name**: `aplikasiku-nd` (bebas)
   - **Database Password**: buat password kuat, **simpan** di tempat aman (dipakai untuk koneksi database langsung, bukan untuk website).
   - **Region**: pilih yang terdekat (cth: Singapore).
4. Klik **Create new project** dan tunggu ±2 menit hingga siap.

## 2. Menjalankan SQL Skema

1. Di Dashboard Supabase, buka menu **SQL Editor** → **New query**.
2. Buka file `sql/supabase-schema.sql` dari proyek ini, **salin seluruh isinya**, tempel ke editor, lalu klik **Run**.
3. Jika berhasil akan muncul `Success. No rows returned`. Verifikasi di **Table Editor** — tabel yang harus muncul:
   `categories, applications, app_demos, inquiries, follow_ups, testimonials, website_settings, faqs, posts, admins`.
4. Skema sudah berisi: foreign key, index, trigger `updated_at`, fungsi `increment_app_view`, **RLS aktif di semua tabel**, bucket Storage `media`, tabel `app_demos` untuk fitur Aplikasi Demo (Bagian 8), serta **data contoh** (10 kategori, 10 aplikasi, FAQ, testimoni, 3 artikel, pengaturan).

> Jalankan sekali saja. Menjalankan ulang aman (semua perintah memakai `if not exists` / `on conflict do nothing`), namun tidak perlu.
>
> **Database yang sudah lama berjalan** (belum punya tabel `app_demos`) tidak perlu mengulang seluruh skema — cukup jalankan `sql/tambah-demo.sql`: menambahkan tabel demo + kolom bendera + trigger + kebijakan RLS secara aman (tiap langkah melaporkan `OK`/`GAGAL` di panel hasil Run).

## 3. Mengatur URL & API Key

1. Di Dashboard Supabase, buka **Project Settings** (ikon gerigi) → **API**.
2. Salin dua nilai ini:
   - **Project URL** — bentuknya `https://xxxxxxxxxxxx.supabase.co`
   - **anon public** key (di bawah Project API Keys) — key panjang `eyJ...`
3. Buka file `js/config.js` di proyek ini, isi:

```js
SUPABASE_URL: "https://xxxxxxxxxxxx.supabase.co",
SUPABASE_ANON_KEY: "eyJhbGciOi....(anon public key)",
```

4. Simpan file, muat ulang website. Badge **"Mode Demo"** hilang — website kini memakai data Supabase nyata.

**PERINGATAN KEAMANAN**

- Gunakan **hanya** key `anon/public`. **JANGAN PERNAH** menaruh `service_role` key di frontend atau di repo — key itu bisa menghapus semua data dan melewati RLS.
- Key anon aman dipublikasikan karena keamanan diatur oleh **Row Level Security** (sudah dikonfigurasi pada SQL).
- Opsional: isi `SITE_URL` di `js/config.js` dengan domain final (cth: `https://www.aplikasiku.nd`) untuk canonical/SEO.

## 4. Konfigurasi Storage

Bucket `media` **sudah dibuat otomatis** oleh SQL (publik, untuk logo/thumbnail/screenshot) lengkap dengan kebijakan akses: publik bisa membaca, hanya admin yang bisa mengunggah.

Verifikasi: **Storage** di sidebar → harus ada bucket `media`.

Cara pakai: di dashboard admin → tambah/edit aplikasi → **Pilih Gambar** pada kolom thumbnail/screenshot. File terunggah ke `media/thumbnails/...` atau `media/screenshots/...` dan URL-nya otomatis terisi. URL gambar eksternal juga tetap didukung (kolom URL dapat diisi manual).

Batas ukuran upload default Supabase adalah 50MB per file; kompres gambar ke ~200-500KB agar website tetap cepat.

## 5. Login Admin (Supabase Auth)

1. Pastikan SQL (Bagian 2) sudah dijalankan dan `config.js` sudah diisi.
   **Urutan penting: skema SQL harus sudah berhasil di-Run SEBELUM membuat user** — trigger `handle_new_user` baru ada setelah skema terpasang, sehingga user yang dibuat sebelumnya tidak otomatis tercatat di tabel `admins`.
2. Buat akun admin **pertama**:
   - Dashboard Supabase → **Authentication** → **Users** → **Add user** → **Create new user**.
   - Isi email + password, dan pastikan **Auto Confirm User** dicentang. Bila tidak dicentang, email harus dikonfirmasi dulu — login akan ditolak dengan pesan *"Email not confirmed"*.
3. User pertama **otomatis menjadi admin** melalui trigger `handle_new_user` (masuk ke tabel `admins`). **Jika user dibuat sebelum skema dijalankan**, trigger tidak sempat mencatatnya — jalankan sekali di SQL Editor untuk mencatat semua user yang ada:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users
   where not exists (select 1 from public.admins)
   on conflict (user_id) do nothing;
   ```
   Bila perlu admin tambahan setelahnya, login dulu dengan admin pertama, lalu jalankan:
   ```sql
   insert into public.admins (user_id)
   values ('<UUID user baru dari Authentication > Users>');
   ```
4. Buka `login.html` di website → masukkan email & password → Anda diarahkan ke `admin.html`. Bila login gagal, pesan di layar kini menjelaskan penyebab persisnya (email belum dikonfirmasi / password salah / belum tercatat di `admins`) beserta langkah perbaikannya; diagnosa lengkap ada di `sql/cek-storage.sql` blok 6.
5. Lupa password? Klik **"Lupa password?"** di halaman login (email reset dikirim Supabase; atur redirect di Authentication → URL Configuration bila perlu).
6. Logout ada di sidebar admin. Mengakses `admin.html` tanpa login akan dialihkan ke `login.html`.

> **Admin = tabel `admins`.** Akun Supabase yang tidak tercatat di tabel ini tidak dapat masuk dashboard (login akan ditolak oleh pengecekan `is_admin()`).
> **Email = harus terkonfirmasi.** User dengan `email_confirmed_at` kosong selalu ditolak Supabase, meski sudah menjadi admin.

## 6. Deploy ke GitHub & Vercel

**A. Push ke GitHub**

```bash
cd aplikasiku-nd
git init
git add .
git commit -m "Aplikasiku.nd — website katalog aplikasi digital"
git branch -M main
git remote add origin https://github.com/<username>/aplikasiku-nd.git
git push -u origin main
```

> `js/config.js` berisi anon key + URL — **aman untuk repo publik** karena proteksi datanya ada di RLS Supabase. Jangan simpan service_role key di repo.

**B. Deploy ke Vercel**

1. Buka <https://vercel.com> → **Sign in with GitHub**.
2. **Add New... → Project** → pilih repo `aplikasiku-nd`.
3. Framework Preset: **Other** (statis — tidak perlu build command; Output Directory: `./`).
4. Klik **Deploy** — ±30 detik, website live di `https://aplikasiku-nd.vercel.app`.
5. (Opsional) Domain sendiri: **Project → Settings → Domains** → tambahkan domain Anda dan ikuti pengaturan DNS yang ditampilkan. Setelah domain aktif, isi `SITE_URL` di `js/config.js`, lalu perbarui `sitemap.xml` dan `robots.txt` dengan domain final, dan push ulang.

File `vercel.json` di proyek ini menambahkan URL ramah SEO `https://domain/aplikasi/<slug>` yang otomatis membuka halaman detail.

**C. Perbarui konten setelah live** — semua konten (hero, CTA, harga, WA, dll) dikelola dari dashboard admin; tidak perlu deploy ulang untuk mengubah konten.

## 7. Menambahkan Aplikasi Baru

1. Login di `login.html` → buka **Manajemen Aplikasi** → **Tambah Aplikasi**.
2. Isi kolom:
   - **Nama Aplikasi** (slug dibuat otomatis, dipakai untuk URL detail).
   - **Kategori** — pilih; tambah kategori baru di menu **Manajemen Kategori**.
   - **Thumbnail** — unggah gambar (disarankan 1200x750px, 16:9) atau tempel URL.
   - **Deskripsi singkat** (1-2 kalimat, tampil di kartu) dan **deskripsi lengkap** (pisahkan paragraf dengan baris kosong).
   - **Latar belakang, manfaat, fitur** — fitur ditulis satu per baris; 3 fitur pertama tampil di kartu katalog.
   - **Screenshot** — unggah satu per satu atau tempel URL per baris; tampil sebagai galeri dengan lightbox.
   - **Link demo / aplikasi utama / video** — kosongkan bila belum ada; tombol demo akan otomatis mengarah ke WhatsApp. Untuk video, tempel tautan YouTube bentuk apa pun (`watch?v=…`, `youtu.be/…`, `/shorts/…`, `/embed/…`; Vimeo dan Google Drive juga didukung) — website otomatis mengubahnya menjadi format embed. Syarat video bisa tampil: status **Publik atau Tidak Terdaftar** (bukan Privat) dan pengaturan **Allow embedding** aktif di YouTube Studio; jika tidak, muncul pesan "menolak untuk terhubung".
   - **Aplikasi Demo — Unggah index.html** — pasang demo yang BISA DICOBA pengunjung langsung dari website (lihat Bagian 8).
   - **Harga & tipe harga** — `Sekali Bayar`/`Langganan` isi angka (tanpa titik); `Konsultasi`/`Gratis` biarkan 0.
   - **Status** — `Tersedia` / `Dalam Pengembangan` / `Segera Hadir` (jadi badge warna di kartu).
   - **Unggulan** — aktifkan untuk menampilkan aplikasi di beranda (maks. 3 terbaik agar grid rapi).
   - **Data contoh** — aktifkan hanya untuk aplikasi demo; kartu mendapat label "Contoh".
3. Klik **Simpan** → aplikasi langsung tampil di katalog, kategori, dan pencarian.
4. Gunakan ikon **mata** untuk pratinjau halaman publik, **pensil** untuk edit, **tempat sampah** untuk hapus (ada dialog konfirmasi).

## 8. Fitur Aplikasi Demo (index.html)

Fitur ini menambahkan demo yang **bisa dicoba langsung oleh pengunjung** dari website — tanpa sesi terjadwal dan tanpa tautan file yang bisa disebar. Demo berbentuk **satu file `index.html`** per aplikasi, diunggah dari dashboard admin.

**Cara kerja**

- Admin membuka **Manajemen Aplikasi** → edit/tambah aplikasi → bagian **Aplikasi Demo — Unggah index.html** → pilih file → **Simpan**. Status demo (nama file, ukuran, izin unduh) tampil di form, dengan tombol **Pratinjau** dan **Hapus**.
- Pengunjung melihat tombol **Demo** pada kartu katalog dan **Coba Demo** di halaman detail → membuka halaman `demo.html` yang menjalankan demo di dalam **iframe sandbox** (navigasi ke halaman website diblokir sandbox; demo berjalan di lingkungan terpisah).
- **Tidak ada tautan file langsung**: konten demo disimpan di tabel `app_demos` (database), bukan sebagai file di bucket publik, sehingga tidak ada URL yang bisa dibagikan atau di-*right-click save*.
- **Unduhan dikendalikan admin**: sakelar **"Izinkan pengunjung mengunduh file demo"** di form aplikasi. Nonaktif (bawaan) → tombol unduh tidak muncul di mana pun. Aktif → tombol **Unduh Demo** tampil di halaman detail dan viewer; file dibuat sebagai *Blob* dari konten, tetap tanpa URL publik.
- Kolom `has_demo` dan `demo_allow_download` pada tabel `applications` dirawat otomatis oleh trigger — kartu/detail/table admin langsung ikut berubah.

**Syarat file demo**

1. Satu file `index.html` mandiri: CSS/JS **inline** atau dimuat dari CDN; gambar sebaiknya base64 atau URL eksternal. File pendamping (style.css lokal, js/core.js lokal) **tidak akan terbaca** oleh viewer.
2. Ukuran maksimal **5MB** (Supabase) / **1,5MB** (Mode Demo, karena batas localStorage).
3. Demo **boleh memakai `localStorage`/`sessionStorage`** (misal menyimpan data form atau hasil pengerjaan) — penyimpanan berjalan normal di dalam viewer. Tetap **jangan pernah** menaruh kode/data rahasia di file demo (pengunjung memang bisa melihat dan menjalankannya).

**Instalasi**

- Instalasi baru: sudah termasuk di `sql/supabase-schema.sql` (bagian 13) — tidak ada langkah tambahan.
- Database lama: jalankan `sql/tambah-demo.sql` di SQL Editor (aman diulang; tiap langkah melaporkan `OK`/`GAGAL`), lalu Ctrl+Shift+R.

> **Catatan kejujuran teknis**: proteksi "tidak bisa diunduh" berhenti pada level tampilan — tidak ada file dan tidak ada tombol unduh. Pengguna ahli yang sengaja mengekstrak konten halaman secara teknis tetap bisa melihat kode demo yang mereka jalankan; itu sifat semua aplikasi web. Untuk kode yang benar-benar rahasia, batasi yang di-demo dan jangan sertakan modul inti.

## 9. Pengelolaan Website Harian

- **Nomor WhatsApp**: menu **Pengaturan Website** → tab *Kontak & Sosial* → kolom *Nomor WhatsApp* (format `62xxx`). Semua tombol WA di seluruh halaman mengikuti nomor ini.
- **Logo, favicon & identitas**: tab *Identitas & Logo* — unggah logo utama (navbar), logo putih (footer), favicon, dan gambar Open Graph; berkas tersimpan di Storage folder `brand/`. Klik *Pilih Gambar* → terunggah → *Simpan Identitas*. Tombol *Hapus* mengosongkan slot (kembali ke logo bawaan).
- **Warna tema situs**: tab *Tampilan & Warna* — pilih 1 dari 6 preset atau atur warna kustom; pratinjau langsung tampil sebelum disimpan. Opsi *Gaya Navbar* mengubah navbar menjadi gelap (navy). *Kembalikan Bawaan* mereset ke Electric Blue.
- **Kontak & media sosial**: tab *Kontak & Sosial* — email, jam operasional, alamat, serta tautan Instagram/Facebook/LinkedIn/TikTok/YouTube. Mengosongkan tautan menyembunyikan ikonnya di footer.
- **SEO**: tab *SEO* — SEO title, meta description, dan domain produksi (canonical/OG). Sejak v1.11 angka statistik beranda tidak diisi di sini lagi — semuanya dihitung otomatis dari katalog.
- **Koneksi Supabase dari panel**: tab *Koneksi Supabase* — tempel Project URL & anon key, klik *Uji Koneksi* (mengecek tabel dan bucket storage), lalu *Simpan & Hubungkan* (halaman dimuat ulang dalam mode Supabase). Koneksi ini bersifat per-browser; untuk produksi permanen isi `js/config.js` (Bagian 3). Tombol *Putuskan* menghapus override dan kembali ke Mode Demo.
- **Headline beranda & CTA**: menu **Manajemen Konten** → *Hero Halaman Beranda* dan *Call to Action Beranda*.
- **Testimoni & FAQ**: menu **Manajemen Konten** — atur aktif/nonaktif dengan saklar, tambah/edit/hapus bebas.
- **Prospek (pelanggan potensial)**: menu **Manajemen Prospek** — setiap pengiriman formulir muncul di sini dengan status `Baru`. Alur kerja: ubah status ke `Dihubungi` → catat hasil di **follow-up** (dengan tanggal) → `Negosiasi` → `Deal` atau `Tidak Lanjut`. Tombol WhatsApp di tabel/detail prospek membuka chat dengan nomor pemohon.
- **Artikel blog**: menu **Artikel / Blog** → tulis judul, ringkasan, konten (paragraf dipisah baris kosong; baris berawalan `- ` menjadi daftar), lalu publikasikan.
- **Statistik beranda (jujur sejak v1.11)**: keempat angka — *Total Aplikasi*, *Total Kategori*, *Proyek Selesai* (aplikasi berstatus "Tersedia"), dan *Total Dilihat* (akumulasi view_count) — dihitung OTOMATIS dari katalog nyata; chip di hero juga ikut. Tidak ada angka manual: web selalu menunjukkan data yang benar-benar ada sehingga pelanggan bisa percaya.
- **SEO**: *SEO Title* dan *Meta Description* di **Pengaturan Website** tab *SEO* dipakai sebagai judul/deskripsi situs. Untuk hasil maksimal di Google, lengkapi deskripsi tiap aplikasi dan rutin terbitkan artikel.

**Update sampai ke publik — dua jalur**

1. **Perubahan kode/tampilan** (CSS, JS, halaman HTML): unggah berkas baru ke repo GitHub → GitHub Pages membangun ulang otomatis ±1–2 menit → **semua orang yang membuka link yang sama melihat versi baru tanpa melakukan apa pun**. Supaya perubahan langsung menggantikan cache browser pengunjung (tidak menunggu ±10 menit cache GitHub Pages), naikkan angka versi aset pada file HTML yang terkait: `css/style.css?v=1.3` → `?v=1.4` (pola sama untuk `js/*.js`).
2. **Perubahan data lewat panel admin** (tambah/edit aplikasi, konten, prospek, artikel): tersimpan di database Supabase sebagai satu sumber tunggal. Selama `js/config.js` berisi `SUPABASE_URL` + `SUPABASE_ANON_KEY`, **setiap pengunjung otomatis terhubung ke database yang sama begitu membuka link — tanpa mengatur, tanpa login, tanpa punya akun Supabase sendiri**. Perubahan admin langsung terlihat oleh publik saat halaman dibuka/di-refresh.
   - Pengunjung **tidak perlu** mengatur koneksi apa pun — koneksi dipasang SEKALI oleh pemilik situs di `js/config.js`.
   - Tanpa Supabase sama sekali (Mode Demo), data panel admin hanya ada di browser admin — situs statis GitHub Pages tidak punya penyimpanan bersama, jadi tidak ada cara data tersebut tampil untuk publik. Alternatifnya: tulis datanya langsung ke berkas (misal `js/demo-data.js`) lalu push ke GitHub.

## 10. Mode Demo

Website berjalan dalam **Mode Demo** bila `SUPABASE_URL`/`SUPABASE_ANON_KEY` di `js/config.js` masih kosong.

- Seluruh halaman dan CRUD berfungsi memakai **data contoh** yang tersimpan di `localStorage` browser.
- Login admin demo: `admin@aplikasiku.nd` / `demo1234` (tercantum di halaman login).
- Upload gambar dibatasi 400KB dan tersimpan sementara di browser; unggahan file demo (index.html) dibatasi 1,5MB.
- Data demo **tidak** terlihat oleh orang lain dan tidak menghubungi server apa pun.
- Begitu Supabase diisi, mode demo otomatis nonaktif (badge "Mode Demo" hilang).

Mode demo berguna untuk mencoba seluruh alur — termasuk dashboard admin — sebelum database nyata disiapkan.

## 11. Keamanan & Pemeliharaan

- **Kunci**: hanya `anon` key di frontend. Jangan pernah membagikan `service_role` key. Bila terlanjur, **rotate** key di Supabase → Settings → API.
- **RLS aktif di semua tabel** — jangan dinonaktifkan. Uji: buka website dalam mode incognito; Anda harus bisa membaca katalog tetapi tidak bisa mengubah apa pun.
- **Akun admin**: minimalkan jumlah admin; hapus dari tabel `admins` bila ada yang keluar dari tim.
- **Backup**: Supabase otomatis menyimpan backup harian (paket Pro). Untuk paket gratis, gunakan skrip `tools/backup-supabase.sh` mingguan (lihat Bagian 12) — lebih cepat daripada ekspor manual.
- **Performa**: kompres gambar sebelum upload (cth: squoosh.app); SVG thumbnail bawaan sudah sangat ringan.
- **Pembaruan konten rutin**: terbitkan artikel 1-2x per bulan dan perbarui status aplikasi — membantu SEO dan kepercayaan pengunjung.

---

## 12. Kepatuhan Standar (v1.4)

Sejak v1.4, proyek menyertakan perangkat kepatuhan untuk 9 standar. Ringkasan
pemetaan standar → perangkat → kewajiban rutin Anda:

| Standar | Perangkat di proyek | Kewajiban Anda |
|---|---|---|
| **GitHub & Cloudflare Deployment** | Aset berversi `?v=`, `_headers` (Cloudflare), `404.html`, `robots.txt`, `sitemap.xml`, `vercel.json`, `docs/ALUR-UPDATE.md` | Upload semua file saat update; pastikan CI hijau sebelum menganggap rilis selesai |
| **PWA-001** (Progressive Web App) | `manifest.webmanifest`, ikon 192/512 + maskable (`assets/img/icons/`), service worker `sw.js`, registrasi otomatis di `main.js` | Saat mengubah CSS/JS: naikkan `?v=` **dan** angka `CACHE` di `sw.js` agar cache PWA ikut segar |
| **QA-001** (Quality Assurance) | CI GitHub Actions (`.github/workflows/ci.yml`): `node --check` + 6 uji browser Playwright; uji bisa dijalankan lokal: `npm install` → `npx playwright test` | Jangan merge/upload saat CI merah; tambahkan 1 uji baru untuk setiap fitur penting |
| **REL-001** (Production Release) | `CHANGELOG.md` (Keep a Changelog + SemVer), `package.json` `"version"`, alur di `docs/ALUR-UPDATE.md` | Catat setiap perubahan di CHANGELOG sebelum push; gunakan urutan edit → catat → naik versi → push |
| **LIC-001** (Licensing) | `LICENSE` (hak cipta proprietary) + tabel atribusi pihak ketiga di README | Tetap sertakan file LICENSE & atribusi bila menyerahkan kode ke klien |
| **DOC-001** (Documentation) | README, `docs/PANDUAN-LENGKAP.md`, `docs/ALUR-UPDATE.md`, `docs/DR-BCP.md`, komentar berbahasa Indonesia di kode/SQL | Perbarui dokumen terkait setiap menambah fitur — dokumen usang = standar dilanggar |
| **MNT-001** (Maintenance) | Tabel "Jadwal Perawatan" di README; CDN `@supabase/supabase-js` dikunci `@2.120.0` | Jalankan jadwal: mingguan backup, bulanan retensi + cek pembaruan, kuartalan uji restore + CI |
| **BCP-001** (Backup & DR) | `tools/backup-supabase.sh`, Admin > Pengaturan > **Data & Cadangan** (ekspor JSON satu klik, v1.9), `docs/DR-BCP.md` (RPO 7 hari / RTO 1 hari + prosedur restore A–D), `sql/retensi-data.sql` | Backup mingguan sebelum update; isi log uji restore di DR-BCP setiap kuartal |
| **PDP-001** (Perlindungan Data Pribadi) | `kebijakan-privasi.html` (UU PDP 27/2022), kotak persetujuan wajib di formulir kontak, tautan privasi di footer, retensi 24 bulan | Jangan tambah pengumpulan data baru tanpa memperbarui Kebijakan Privasi; tanggapi permintaan hapus data ≤ 14 hari kerja |

**Kewajiban yang tetap manual (tidak bisa diotomasi):** menjalankan backup
mingguan, mengisi log uji restore, mengupdate Kebijakan Privasi bila data
yang dikumpulkan berubah, dan merespons permintaan hak subjek data.

**Memeriksa kepatuhan dengan cepat:**

1. CI hijau di tab **Actions** → QA & Deployment aman.
2. `kebijakan-privasi.html` terbuka + kotak persetujuan muncul → PDP aman.
3. Ada folder `backups/<minggu-ini>/` → BCP aman.
4. Entri terakhir `CHANGELOG.md` = versi yang sedang online → REL aman.

---

## 13. Notifikasi Email & Anti-Spam (v1.6)

### A. Email otomatis tiap permintaan konsultasi (Edge Function + Resend)

**Arsitektur**: pengunjung mengirim formulir → baris baru masuk tabel `inquiries`
→ trigger database (pg_net) memanggil Edge Function `inquiry-notify` → fungsi
mengirim email bergaya merek ke email admin via [Resend](https://resend.com).
Berjalan di server Supabase — tidak bisa dilewati atau dimatikan dari browser.

**Langkah sekali setup:**

1. **Akun Resend** — daftar di [resend.com](https://resend.com) (gratis 100
   email/hari), buat API Key, salin `re_...`.
2. **Pasang Supabase CLI** ([docs.supabase.com/functions](https://supabase.com/docs/guides/functions)) lalu dari folder proyek:
   ```bash
   supabase login
   supabase link --project-ref <PROJECT_REF>
   supabase secrets set \
     RESEND_API_KEY=re_xxx \
     NOTIFY_EMAIL=email-admin@aplikasikund.com \
     WEBHOOK_SECRET=<teks-acak-panjang> \
     TURNSTILE_SECRET_KEY=0x4AAAAAAA... \
     FROM_EMAIL="Aplikasiku.nd <notifikasi@aplikasikund.com>" \
     SITE_URL="https://aplikasikund.com"
   supabase functions deploy inquiry-notify --no-verify-jwt
   ```
   Tanpa FROM_EMAIL: email terkirim dari sandbox `onboarding@resend.dev`
   (hanya sampai ke email pemilik akun Resend). Agar mengirim ke email
   admin mana pun: verifikasi domain di Resend (Domain → Add Domain →
   pasang 3 record DNS di Cloudflare), baru gunakan FROM_EMAIL.
   `TURNSTILE_SECRET_KEY` diisi setelah widget Turnstile dibuat (langkah
   B di bawah). Bila widget belum ada, verifikasi token di server
   otomatis dilewati — formulir tetap berjalan selama masa transisi.
3. **Trigger database** — buka `sql/webhook-inquiry.sql`, ganti
   `<PROJECT_REF>` dan `<WEBHOOK_SECRET>` (SAMA dengan secret di langkah 2),
   jalankan di Supabase SQL Editor (aman diulang).
4. **Uji** — blok verifikasi (b) di file SQL menyisipkan baris uji;
   email masuk dalam beberapa detik. Log fungsi: Dashboard → Edge
   Functions → inquiry-notify → Logs.

**Catatan keamanan**: semua kunci rahasia hanya tinggal sebagai *secret*
Supabase — tidak pernah menyentuh kode frontend. Karena
`--no-verify-jwt`, fungsi memverifikasi header `x-webhook-secret`.

### B. Anti-spam formulir kontak (honeypot + Cloudflare Turnstile)

Formulir kontak kini TIGA lapis:

1. **Honeypot** (dua tempat) — kolom `#f-website` tersembunyi dari manusia.
   Bot yang mengisinya mendapat halaman "sukses" palsu **tanpa data
   tersimpan**; nilai yang sama dicek ulang di server oleh Edge Function.
   Aktif permanen, tanpa konfigurasi.
2. **Cloudflare Turnstile** (opsional, gratis) di halaman:
   - Dashboard Cloudflare → Turnstile → *Add site* → domain
     `aplikasikund.com` → salin **Sitekey** (publik) dan **Secret Key**
     (untuk server).
   - Isi `TURNSTILE_SITE_KEY: "0x..."` di `js/config.js`, upload ulang.
   - Widget muncul otomatis di atas tombol kirim; formulir menolak kirim
     bila verifikasi belum selesai; token selalu di-reset setelah sukses
     maupun gagal agar pengiriman ulang tidak memakai token mati.
   - **Kosongkan sitekey** = formulir berjalan normal tanpa widget (cocok
     untuk Mode Demo / pengembangan lokal — tanpa error console).
   - **Subdomain otomatis tercakup**: Turnstile memvalidasi hostname dan
     seluruh subdomainnya — satu sitekey untuk `aplikasikund.com` sudah
     berlaku pada aplikasi-aplikasi subdomain kelak (Bagian 14).
3. **Verifikasi token DI SERVER (mode submit)** — token yang dikirim
   formulir diverifikasi ulang ke endpoint `siteverify` Cloudflare oleh
   Edge Function `inquiry-notify` (memakai secret `TURNSTILE_SECRET_KEY`),
   sebelum baris disimpan dengan service role. Bot yang memanggil REST
   Supabase langsung **ditolak 400** — widget di halaman saja tidak lagi
   dianggap cukup.

**Alur pengiriman formulir (v1.6)**:

```
formulir kontak → POST /functions/v1/inquiry-notify (mode: submit)
  ├─ validasi field + honeypot lapis server
  ├─ siteverify Turnstile (bila TURNSTILE_SECRET_KEY terpasang)
  ├─ insert baris `inquiries` (service role)
  └─ trigger database → fungsi (mode webhook) → email admin via Resend
```

**Masa transisi yang jujur**: bila fungsi belum di-deploy (404) atau
gagal jaringan, lapisan data otomatis memakai jalur cadangan insert anon
langsung — formulir tetap hidup, konsol menandai `inquiry-notify belum
tersedia`. Kegagalan validasi/verifikasi dari fungsi (4xx) TIDAK
di-fallback, sehingga proteksi tidak bisa dilewati. Setelah fungsi
terbukti (email masuk + baris muncul di Admin > Prospek), jalankan
`sql/opsional-kunci-inquiry.sql` untuk menutup jalur anon selamanya —
pintu masuk inquiry menjadi Edge Function tunggal.

### 13.1 Realtime dashboard (v1.9)

Dashboard admin menampilkan 4 grafik statistik yang mengikuti data
SECARA REALTIME:

```
Admin Dashboard
  ├─ Mode Supabase : DB.subscribeRealtime → postgres_changes
  │   (INSERT/UPDATE/DELETE pada 6 tabel) → grafik & kartu langsung
  │   berganti tanpa memuat ulang halaman; penanda hijau
  │   "Realtime aktif" pada kepala panel Grafik Statistik.
  ├─ Jaring pengaman: polling 60 detik otomatis bila langganan
  │   gagal/terputus, tombol "Muat Ulang" manual, teks
  │   "Diperbarui HH:MM:SS".
  └─ Mode Demo     : polling (tidak ada server) — penanda oranye
      "Auto-refresh 60 dtk".
```

**WAJIB**: jalankan `sql/realtime-dashboard.sql` di Supabase SQL
Editor (aman diulang). Publication `supabase_realtime` kosong secara
bawaan — tanpa berkas ini, berlangganan dari klien tidak menerima
event apa pun dan dashboard hanya memakai polling. Event menghormati
RLS: baris `inquiries` hanya terkirim ke klien admin yang login.
Ekspor data juga lebih lengkap di v1.9: Admin > Pengaturan Website >
tab **Data & Cadangan** → "Ekspor Semua Data (JSON)" (cadangan DR
satu klik, melengkapi `tools/backup-supabase.sh`), plus tombol
"Ekspor CSV" pada Admin > Aplikasi dan Admin > Prospek.

---

## 14. Arsitektur Domain: Utama & Subdomain Aplikasi (v1.6)

Pola hosting yang menjadi target akhir proyek ini:

```
aplikasikund.com          → KATALOG APLIKASIKU.ND (situs ini, project
                            Cloudflare Pages di ROOT domain) — domain utama
absensi.aplikasikund.com  → Aplikasi Absensi  (project Pages terpisah)
kasir.aplikasikund.com    → Aplikasi Kasir    (project Pages terpisah)
...                       → satu subdomain per aplikasi produk
```

**Langkah menjadikan aplikasi sebagai subdomain:**

1. Deploy aplikasi ke project Cloudflare Pages **tersendiri** (satu
   project = satu aplikasi; `robots.txt`, `sitemap.xml`, dan `_headers`
   dikelola masing-masing).
2. Project Pages → **Custom domains** → tambahkan
   `nama-aplikasi.aplikasikund.com`. Karena zona DNS `aplikasikund.com`
   berada di akun Cloudflare yang sama, CNAME biasanya dibuat otomatis;
   bila manual, arahkan CNAME ke `<project>.pages.dev` (Proxied).
3. Di katalog ini, isi link produk lewat **Dashboard Admin → Aplikasi →
   Edit → kolom link demo/website** dengan
   `https://nama-aplikasi.aplikasikund.com` — kartu katalog dan halaman
   detail langsung menunjuk ke subdomain aplikasinya.
4. SEO per subdomain: tiap aplikasi punya `robots.txt` + `sitemap.xml`
   sendiri dan terdaftar terpisah di Search Console. Sitemap utama
   `aplikasikund.com` tidak berubah.

**Yang otomatis mengikuti pola ini:**

- **Turnstile**: satu widget dengan hostname `aplikasikund.com` berlaku
  untuk SEMUA subdomain (Cloudflare memvalidasi hostname dan subdomainnya)
  — tidak perlu membuat widget baru per aplikasi.
- **www**: tambahkan `www.aplikasikund.com` sebagai custom domain kedua
  dengan redirect 301 ke root. Sampai sekarang BELUM dipasang — pengunjung
  yang mengetik `www.` gagal membuka situs (cek Cloudflare Pages →
  Custom domains).
- **Backend**: aplikasi subdomain boleh berbagi project Supabase yang
  sama atau punya project sendiri; Edge Function `inquiry-notify` milik
  katalog ini mengurus inquiry formulir kontak katalog saja.

---

## 15. Standarisasi Digital (v1.7)

Update ini menaikkan kualitas situs ke standar aplikasi digital modern.
Semua perubahan dicatat di `CHANGELOG.md` (entri 1.7.0); ringkasan yang
perlu Anda ketahui untuk pengelolaan sehari-hari:

### Yang diperbaiki

1. **Judul halaman unik per halaman (SEO).** Sebelumnya "SEO Title" di
   Pengaturan Website menimpa judul SEMUA halaman sehingga Google melihat
   judul identik di mana-mana. Kini SEO Title hanya berlaku untuk beranda;
   halaman lain memakai judul miliknya (cth. "Katalog Aplikasi —
   Aplikasiku.nd"). Tidak ada pengaturan baru — perilaku lama yang salah
   saja yang diperbaiki.
2. **Ikon PWA maskable kini ada.** Android yang meng-install situs ini
   sebagai aplikasi sebelumnya gagal menampilkan ikon (404). Kini
   `assets/img/icons/maskable-512.png` tersedia, ditambah
   `apple-touch-icon.png` (iOS) dan `favicon.ico` (peramban lama).

### Yang ditambahkan

1. **Halaman Syarat & Ketentuan** (`syarat-ketentuan.html`) — melengkapi
   Kebijakan Privasi sebagai kelengkapan legalitas produk digital:
   aturan penggunaan demo, pemesanan, garansi, HKI, hingga hukum yang
   berlaku. Tautannya sudah ada di footer semua halaman dan sitemap.
   Edit isinya langsung bila ada kebijakan bisnis yang ingin diubah.
2. **Header keamanan otomatis** — file `_headers` (Cloudflare Pages) dan
   `vercel.json` (Vercel) kini mengirim X-Frame-Options, nosniff,
   Referrer-Policy, Permissions-Policy, dan HSTS pada semua halaman.
   Cek dengan: `curl -sI https://aplikasikund.com | grep -i x-frame`.
3. **Aksesibilitas** — skip-link "Langsung ke konten utama" (tekan Tab di
   halaman mana pun), toast yang terbaca pembaca layar, dialog konfirmasi
   bisa ditutup dengan **Esc**, dan animasi dimatikan otomatis bagi
   pengguna yang mengaktifkan "reduce motion" di perangkatnya.
4. **Tombol kembali ke atas** + **peringatan koneksi** — muncul otomatis;
   tidak ada yang perlu diatur.
5. **Uji otomatis (QA)** — `tests/standar.spec.js` berisi 6 uji browser
   (beranda, judul unik, PWA, katalog, detail, aksesibilitas) yang dijalankan
   GitHub Actions di `.github/workflows/ci.yml` setiap push. Jalankan
   lokal: `npm install && npx playwright install chromium && npx playwright test`.
6. **Muat lebih cepat** — semua skrip kini `defer`: teks halaman langsung
   tampil tanpa menunggu CDN Supabase selesai (PERF).

### Yang perlu dilakukan setelah update

- Upload seluruh isi zip ke repo (semua HTML naik ke `?v=1.7`,
  `sw.js` naik ke cache `aplikasiku-nd-v1.7`).
- Tidak ada perubahan database/SQL untuk rilis ini.
- Setelah deploy, cek cepat: buka halaman katalog → judul tab browser
  harus "Katalog Aplikasi — Aplikasiku.nd" (bukan judul beranda).

---

## 16. Ekspor Prospek, Mode Offline & Data Demo (v1.8)

Update ini menambahkan alat kerja bisnis di panel admin, ketangguhan
offline untuk pengunjung, dan melengkapi data contoh Mode Demo.
Semua perubahan dicatat di `CHANGELOG.md` (entri 1.8.0).

### Yang ditambahkan

1. **Ekspor CSV di Admin > Prospek.** Tombol "Ekspor CSV" di bilah
   alat mengunduh **seluruh baris yang cocok dengan filter aktif**
   (kotak pencarian + dropdown status) sebagai berkas
   `prospek-aplikasikund-<tanggal>.csv`. Kolom: Tanggal, Nama Pemohon,
   Lembaga, WhatsApp, Email, Aplikasi/Jenis, Anggaran, Target Selesai,
   Status, Deskripsi Kebutuhan. Berkas langsung terbuka rapi di
   Excel Indonesia (pemisah titik-koma, BOM UTF-8, CRLF). Gunanya:
   laporan mingguan/manajemen, arsip CRM, atau impor ke spreadsheet.
2. **Halaman offline** (`offline.html`). Bila pengunjung kehilangan
   koneksi dan membuka halaman yang belum pernah tersimpan, service
   worker kini menampilkan halaman offline bergaya merek — bukan
   404 — dengan tombol Coba Lagi, Buka Halaman Tersimpan, dan
   **muat ulang otomatis saat koneksi pulih**. Halaman yang pernah
   dibuka tetap tersaji dari cache seperti sebelumnya.
3. **Data contoh prospek** (Mode Demo) — 4 permintaan konsultasi
   (sekolah, yayasan, CV, koperasi) + 3 riwayat follow-up, sehingga
   dashboard, modul Prospek, dan Ekspor CSV bisa dicoba tanpa database.

### Yang perlu dilakukan setelah update

- Upload seluruh isi zip ke repo (semua HTML naik ke `?v=1.8`,
  `sw.js` naik ke cache `aplikasiku-nd-v1.8` + precache offline.html).
- Tidak ada perubahan database/SQL untuk rilis ini.
- Uji cepat setelah deploy: Admin > Prospek > klik **Ekspor CSV** —
  berkas harus terunduh dan terbuka di Excel; lalu matikan internet
  (mode pesawat) dan buka halaman yang belum pernah dikunjungi —
  halaman offline harus tampil, internet nyala kembali = halaman
  termuat ulang otomatis.

---

## 17. Notifikasi Dashboard & Ringkasan Bulanan Otomatis (v1.10)

Dua fitur manajemen yang berjalan tanpa Anda mengatur apa pun setelah
dipasang sekali:

### 17.1 Pusat Notifikasi (lonceng)

- **Lonceng** di bilah atas panel admin menampilkan badge jumlah
  notifikasi belum dibaca. Notifikasi muncul otomatis untuk:
  | Tipe | Pemicu |
  |---|---|
  | `inquiry` | Formulir kontak dikirim (prospek baru) |
  | `deal` | Status prospek diubah menjadi **Deal** |
  | `ringkasan` | Ringkasan bulanan baru selesai dibuat |
  | `sistem` | Info umum |
- Klik item = tandai dibaca **dan** langsung menuju seksi terkait
  (prospek / ringkasan). "Tandai semua dibaca" dan "Hapus yang sudah
  dibaca" tersedia di kepala/kaki dropdown; "Lihat Semua" pada panel
  Dashboard membuka dropdown yang sama.
- **Realtime**: pada Mode Supabase, notifikasi baru (termasuk yang
  dibuat trigger saat dashboard tertutup) diterima tanpa memuat ulang
  halaman — badge naik + toast muncul. Pada Mode Demo, perubahan dari
  tab lain ikut terdeteksi (event `storage`).
- Pada Mode Supabase, notifikasi inquiry/deal dibuat **trigger
  database** (lihat 17.3) — bukan browser — sehingga tetap tercatat
  walau dashboard tidak pernah dibuka.

### 17.2 Ringkasan Bulanan Otomatis

- Menu baru **"Ringkasan Bulanan"** (ikon kalender). Setiap panel
  admin dibuka, generator menghitung semua bulan *tertutup* yang
  belum tersimpan (maks 12 bulan ke belakang) dari data nyata, lalu
  menyimpan snapshot per periode pada tabel `monthly_summaries`.
- Metrik per bulan: **Prospek Masuk** (inquiry dibuat pada bulan itu),
  **Deal** (inquiry bulan itu yang kini berstatus Deal), **Konversi**
  (Deal/Prospek %), **Follow-up** dicatat, **Aplikasi Baru**,
  **Aplikasi Diperbarui**, dan **Kebutuhan Teratas** (jenis inquiry
  terbanyak). Komposisi status disimpan pada kolom `detail` (jsonb).
- Kartu **Bulan Berjalan** menampilkan angka LANGSUNG + delta naik/
  turun dibanding bulan lalu. Panel **Ringkasan Bulan Lalu** memuat
  narasi siap salin ("Salin Teks Ringkasan") untuk WhatsApp/email.
- **Ekspor CSV**: per baris maupun "Ekspor CSV Semua" — format Excel
  Indonesia (BOM UTF-8, pemisah titik-koma, CRLF). Snapshot tidak
  berubah walau data sumber kelak diedit/dibersihkan (retensi) —
  cocok sebagai arsip kinerja bulanan.

### 17.3 Aktivasi (sekali saja)

1. Supabase Dashboard → SQL Editor → jalankan **`sql/notifikasi-
   ringkasan.sql`** (aman diulang): membuat 2 tabel, RLS hanya admin,
   trigger notifikasi, dan menambah keduanya ke publication realtime.
2. Muat ulang admin (Ctrl+Shift+R). Lonceng aktif; buka seksi
   Ringkasan Bulanan — riwayat terisi otomatis.
3. Mode Demo: tanpa langkah apa pun — generator dan notifikasi
   berjalan di localStorage.

> Tanpa SQL, login & seluruh fitur lama tetap berjalan; seksi
> Ringkasan menampilkan petunjuk menjalankan SQL (bukan error).

---

## 18. Tata Kelola & Pertumbuhan (v1.12)

Rilis v1.12 menambahkan 10 peningkatan. SQL-nya satu berkas:
`sql/peningkatan-v1.12.sql` (idempoten, laporan OK/GAGAL per langkah).
Jalankan di SQL Editor setelah v1.10/v1.11.1, lalu Ctrl+Shift+R.

### 18.1 Peran admin: Superadmin vs Editor (Tim Admin)
- **Superadmin** — kuasa penuh: hapus data, pengaturan website, kelola
  tim admin. **Editor** — tambah/ubah kategori, aplikasi, prospek,
  konten, artikel; tidak bisa hapus data maupun ubah pengaturan.
  Penjagaan sebenarnya di database (RLS + RPC), bukan hanya tampilan.
- Lencana peran tampil di bilah pengguna admin. Kelola di
  **Pengaturan Website > tab Tim Admin** (khusus superadmin):
  ubah peran lewat dropdown, hapus, atau "Tambah Admin" lewat email.
- **Cara menambah admin baru:** orang itu WAJIB dulu mendaftar akun di
  halaman login (boleh langsung tidak dipakai), baru ditambahkan lewat
  tab Tim Admin. Admin pertama otomatis superadmin; sistem menolak
  menurunkan/menghapus superadmin terakhir.

### 18.2 Log Aktivitas (audit trail)
Seksi baru "Log Aktivitas" mencatat otomatis setiap insert/update/delete
pada 9 tabel penting: siapa (email atau `(publik)`), kapan, baris apa,
dan kolom apa yang berubah (nilai dulu → sesudah). Ada pencarian, filter
aksi/tabel, ekspor CSV, dan tombol "Bersihkan" (log >90 hari, khusus
superadmin — retensi diatur `apknd_purge_audit`).

### 18.3 Anti-spam level database
Selain Turnstile di browser, database kini menolak (HTTP 400):
- permintaan konten sama (nama + WA) dalam **10 menit** terakhir,
- lebih dari **5 permintaan/jam** dari nomor WA yang sama,
- rem mendesak: **30 permintaan/jam** global (indikasi bot flood).
Pesan penolakan berbahasa Indonesia; formulir menampilkannya apa adanya.

### 18.4 Kanban prospek & follow-up jatuh tempo
Seksi Manajemen Prospek punya dua tampilan: **Tabel** dan **Kanban**
(5 kolom status; seret kartu antar kolom untuk pindah status — tombol
panah sebagai alternatif). Formulir follow-up punya kolom **Jatuh
Tempo**; kartu/tabel menandai telat/H-3, dan saat panel dibuka dibuat
satu notifikasi ringkas per hari bila ada follow-up jatuh tempo.

### 18.5 Moderasi testimoni
Halaman Kontak punya form "Bagikan Pengalaman Anda". Kiriman publik
dipaksa `approved=false` oleh kebijakan RLS (tidak bisa dilewati) dan
hanya tampil di website setelah admin menyetujui (ikon centang di
tabel testimoni). Kiriman admin langsung "Disetujui".

### 18.6 sitemap.xml & feed.xml dari data nyata
Seksi Artikel > "Unduh sitemap.xml" / "Unduh feed.xml" merakit XML dari
kategori/aplikasi/artikel TERKINI. Isi **Domain Produksi** di tab SEO
dahulu. Unggah berkas ke root situs menggantikan berkas lama setiap
kali katalog/artikel berubah besar. Tag RSS autodiscovery sudah ada di
beranda & blog.

### 18.7 Analitik pengunjung & pemantau error (opsional)
- **Umami/Plausible**: isi `ANALYTICS_SRC` + `ANALYTICS_WEBSITE_ID` di
  `js/config.js` (contoh di komentar config). Skrip hanya dimuat bila
  terisi — tanpa konfigurasi nol permintaan jaringan.
- **Sentry**: buat projek di sentry.io (platform JavaScript), salin DSN
  ke `SENTRY_DSN`. Setiap error JS situs & dashboard terkirim ke Sentry
  sebagai rilis `aplikasikund@<versi>` sehingga Anda tahu lebih dulu
  saat ada yang rusak.
- **Uji end-to-end dari panel (v1.12.1)**: Admin → Pengaturan Website →
  tab **Cadangan & Pemantauan** — badge jujur Aktif/Nonaktif per layanan,
  dan tombol **"Kirim error uji"** mengirim event info ke Sentry
  (cek sentry.io → Issues ±30 detik; tidak mengganggu pengunjung).
- **Uptime (opsional)**: monitor HTTP gratis di uptimerobot.com
  (interval 5 menit) agar tahu lebih dulu saat situs turun.

### 18.8 Backup database otomatis mingguan (v1.12.1)
- Aktifkan `.github/workflows/backup.yml` dengan SATU secret repo
  GitHub: **`SUPABASE_DB_URL`** — ambil URI dari Supabase Dashboard →
  **Connect → Session pooler** (WAJIB pooler: koneksi langsung
  `db.<ref>.supabase.co` kini IPv6 dan runner GitHub Actions tidak
  mendukung IPv6), ganti `[YOUR-PASSWORD]` dengan password asli.
  Jangan pakai Transaction pooler (port 6543) untuk pg_dump.
- Setiap **Minggu 08.00 WIB**: `pg_dump` penuh (`.sql.gz`) + dump skema
  terpisah (`.sql`) tersimpan sebagai **artifact 90 hari**, dengan uji
  koneksi + pemeriksaan kewarasan (jumlah tabel & blok data) dan
  ringkasan isi pada halaman run. Bisa dijalankan manual via
  "Run workflow" — jalankan sekali setelah mengisi secret untuk
  memastikan aktif.
- Status & panduan selalu tersedia di panel: Admin → Pengaturan →
  tab **Cadangan & Pemantauan**.
- Tetap pertahankan rutinitas cadangan JSON mingguan dari panel
  (tab Data & Cadangan) sebagai cadangan kedua.
- **Uji pulihkan** (docs/DR-BCP.md §3.4, kuartalan): unduh artifact,
  pulihkan ke PROJECT UJI dulu:
  `gunzip -c cadangan-*.sql.gz > cadangan.sql` lalu
  `psql "$SUPABASE_DB_URL" -f cadangan.sql` — bukan langsung produksi.

---

## Troubleshooting Cepat

| Gejala | Penyebab & Solusi |
|---|---|
| Badge "Mode Demo" masih tampil | `config.js` belum terisi/tersimpan; cek tanda kutip dan koma pada URL & key |
| ERROR `42P01: relation "public.admins" does not exist` saat menjalankan skema | Versi skema lama mendefinisikan fungsi `is_admin()` sebelum tabel `admins` dibuat — gunakan `sql/supabase-schema.sql` versi terbaru (fungsi didefinisikan setelah tabel), jalankan ulang SELURUH file dari database yang masih kosong |
| Klik "Pilih Gambar" tapi tidak terjadi apa-apa | Versi `js/admin.js` lama — perbarui ke versi terbaru (bug `setBusy(null)` membuat proses upload berhenti sebelum dimulai) |
| Upload logo gagal di mode Supabase | Bucket `media` belum dibuat/publik — lihat Bagian 4, atau gunakan *Uji Koneksi* di tab Koneksi Supabase |
| Warna/logo tidak berubah di halaman publik | Tekan Ctrl+Shift+R (hard refresh) — pengaturan dimuat asinkron; pastikan tombol Simpan pada tab terkait sudah diklik |
| Katalog kosong setelah connect | SQL belum dijalankan, atau seed tertimpa — cek Table Editor `applications` |
| Toast kuning "Gagal memuat pengaturan: permission denied for table website_settings" | Kebijakan (policy) baca publik belum terpasang di database — biasanya skema SQL pernah dijalankan sebagian. Jalankan **`sql/perbaikan-policy.sql`** di SQL Editor (aman diulang), muat ulang dengan **Ctrl+Shift+R**. Verifikasi: `sql/cek-storage.sql` blok 7 (inventaris kebijakan per tabel) |
| Login gagal: "permission denied for table admins" | Email/password benar (auth lolos), tetapi kebijakan akses tabel `admins` belum terpasang. Jalankan **`sql/perbaikan-policy.sql`** versi 2 (setiap langkah melaporkan `OK`/`GAGAL` di panel hasil Run — bila ada `GAGAL`, salin pesannya + hasil BAGIAN 1 untuk analisis). Lalu Ctrl+Shift+R dan login ulang |
| Toast "Gagal mengirim: new row violates row-level security policy ... inquiries" saat kirim formulir kontak | Policy INSERT peran anon pada tabel `inquiries` hilang / tidak mencakup anon di database — **formulir produksi ikut kena**. Jalankan **`sql/perbaikan-inquiry.sql`** di SQL Editor (aman diulang: diagnostik + pasang ulang policy eksplisit), lalu kirim ulang formulir uji dan hapus baris uji di Admin > Prospek |
| Login ditolak "bukan admin" | User belum tercatat di tabel `admins` — lihat Bagian 5 langkah 3 |
| Login gagal: "Email belum dikonfirmasi / Email not confirmed" | User dibuat tanpa **Auto Confirm User** — Authentication → Users → klik titik tiga pada user → **Confirm user**; atau matikan **Confirm email** di Authentication → Sign In → Providers → Email |
| Login ditolak "belum tercatat di tabel admins" padahal user sudah dibuat | User dibuat **sebelum** skema SQL dijalankan sehingga trigger tidak mencatatnya — jalankan SQL *backfill* pada Bagian 5 langkah 3, atau `sql/cek-storage.sql` Perbaikan D; cek status lengkap di blok 6 file yang sama |
| Halaman admin putih / tidak mereaksi setelah login | Cache JS lama — tekan **Ctrl+Shift+R**; pastikan `js/admin.js` dan `js/supabase.js` versi terbaru sudah diunggah ke hosting |
| Upload gagal di mode Supabase | Cek kebijakan storage pada SQL (Bagian 12 skema) dan pastikan login admin aktif |
| Formulir gagal terkirim | Validasi RLS menolak input — pastikan nama, WA (8-20 digit), email berisi `@`, dan deskripsi terisi |
| Video demo: "www.youtube.com menolak untuk terhubung" | Tautan berformat `watch?v=` tidak boleh ditampilkan di iframe — versi terbaru otomatis mengonversi semua bentuk tautan ke `/embed/` (fungsi `embedVideoUrl` di `js/core.js`; perbarui berkas itu lalu Ctrl+Shift+R). Tetap menolak? Video bersifat **Privat** atau **Allow embedding** dimatikan pemiliknya — YouTube Studio → video → Detail → cek "Layanan penyematan" |
| Tombol "Coba Demo" tidak muncul padahal demo sudah diunggah | Database lama belum punya tabel `app_demos`/kolom bendera — jalankan **`sql/tambah-demo.sql`**, lalu Ctrl+Shift+R. Di Mode Demo: perbarui semua file (terutama `js/supabase.js`, `js/demo-data.js`) lalu hard refresh |
| Demo terbuka kosong/putih di halaman demo.html | File demo tidak mandiri — viewer hanya menjalankan SATU file `index.html`; gabungkan CSS/JS inline (atau CDN) dan gambar base64 |
| Demo macet di "Memuat data..." dan Console menampilkan `SecurityError: Failed to read the 'localStorage'` | File `demo.html`/`js/page-demo.js` versi lama — sandbox belum membawa `allow-same-origin`. Perbarui **kedua file** tersebut ke versi terbaru lalu Ctrl+Shift+R. Versi baru juga menyisipkan penyimpanan cadangan otomatis bila peramban masih memblokir penyimpanan |
| Console demo menampilkan peringatan Tailwind CDN / LockManager | Bersifat informatif dan tidak mengganggu demo — abaikan saja |
| Upload demo gagal "permission denied for table app_demos" | Kebijakan tabel demo belum terpasang — jalankan `sql/tambah-demo.sql` (Bagian 4 di dalamnya membuat 2 kebijakan RLS) dan pastikan login admin aktif, lalu Ctrl+Shift+R |
| Tidak bisa mengunggah file demo lebih dari batas | Mode Demo membatasi 1,5MB (localStorage), Supabase 5MB — padatkan demo (perkecil gambar, hapus pustaka tak terpakai) atau hubungkan Supabase |
| Halaman detail kosong | URL kehilangan `?id=<slug>` — gunakan tombol Detail dari katalog |
| Data yang diinput admin di laptop tidak muncul di HP/perangkat lain | Koneksi lewat panel admin (tab Koneksi Supabase) tersimpan **hanya di browser itu** (localStorage per perangkat) — perangkat lain masih berjalan Mode Demo dengan data contoh sendiri. Solusi permanen: isi `SUPABASE_URL` dan `SUPABASE_ANON_KEY` di **`js/config.js`**, upload ulang file itu, semua perangkat otomatis terhubung ke database yang sama (Ctrl+Shift+R bila perlu). Catatan: aplikasi yang ditambahkan **sebelum** Supabase terhubung hanya ada di localStorage laptop — input ulang setelah koneksi aktif |
| File sudah di-push ke GitHub tapi tampilan belum berubah di browser | GitHub Pages membangun ulang ±1–2 menit dan cache browser menyimpan aset ±10 menit — tunggu lalu Ctrl+Shift+R. Agar instan untuk semua pengunjung, naikkan versi aset di file HTML terkait (`?v=1.5` → `?v=1.6`) |
| Email notifikasi inquiry tidak masuk | Cek berurutan: (1) trigger terpasang — jalankan verifikasi (a) di `sql/webhook-inquiry.sql`; (2) riwayat panggilan — verifikasi (c) `net._http_response`, `status_code` selain 200 menunjukkan masalah fungsi; (3) log fungsi di Dashboard → Edge Functions; (4) email uji Resend masuk ke folder Spam; (5) domain pengirim belum diverifikasi — tanpa FROM_EMAIL, email hanya sampai ke pemilik akun Resend |
| Lonceng notifikasi tidak muncul notifikasi apa pun (Mode Supabase) | Tabel `notifications` belum ada / trigger belum terpasang — jalankan **`sql/notifikasi-ringkasan.sql`** di SQL Editor (aman diulang), lalu Ctrl+Shift+R. Dropdown lonceng sendiri menampilkan petunjuk bila tabel belum ada |
| Badge lonceng tidak naik saat inquiry baru masuk (Mode Supabase) | Realtime belum menyala — jalankan **`sql/notifikasi-ringkasan.sql`** (menggabungkan `notifications` ke publication) DAN `sql/realtime-dashboard.sql`; pastikan login admin aktif (event menghormati RLS) |
| Seksi Ringkasan Bulanan menampilkan petunjuk "jalankan sql/notifikasi-ringkasan.sql" | Tabel `monthly_summaries`/`notifications` belum ada di database — jalankan berkas SQL tersebut, muat ulang; riwayat terisi otomatis pada kunjungan berikutnya |
| Panel admin menampilkan "Gagal memuat ringkasan — permission denied for table monthly_summaries" (atau ...for table notifications) | **Bukan bug aplikasi** — tabel ada, tetapi peran `anon`/`authenticated` belum mendapat hak akses (GRANT); lazim di Supabase bila SQL dieksekusi lewat sesi peran `supabase_admin`. Jalankan **`sql/perbaikan-ringkasan.sql`** di SQL Editor (aman diulang, setiap langkah dilaporkan OK/GAGAL), lalu Ctrl+Shift+R. Skrip memulihkan pemilik tabel ke `postgres`, memasang GRANT, memastikan RLS/policy/trigger/realtime |
| Tab Tim Admin kosong / seksi Log Aktivitas bilang jalankan SQL v1.12 | Tabel `admins.role`, `audit_log`, RPC tim belum ada — jalankan **`sql/peningkatan-v1.12.sql`** di Supabase SQL Editor (aman diulang), lalu Ctrl+Shift+R |
| "Tambah Admin" menolak: "Belum ada akun dengan email itu" | Pengguna harus mendaftar akun dahulu di halaman login (Supabase Auth), setelah itu tambahkan lewat tab Tim Admin; RPC tidak boleh membuat akun atas nama orang lain demi keamanan |
| Pengiriman formulir kontak ditolak: "Permintaan serupa sudah terkirim…" / "Batas 5 permintaan per jam…" | **Fitur anti-spam database v1.12 berjalan sebagaimana mestinya** (bukan error) — tunggu jeda yang diminta atau hubungi via WhatsApp; bot flood dihentikan rem global 30/jam |
| Testimoni klien yang dikirim dari halaman Kontak tidak tampil di beranda | Kiriman publik **menunggu moderasi** — setujui di Admin > Manajemen Konten (ikon centang pada baris berbadge "Menunggu"); baru muncul di beranda |
| Tombol "Unduh sitemap.xml" bilang "Domain belum diisi" | Isi **Domain Produksi** di Admin > Pengaturan Website > tab SEO, simpan, lalu klik unduh lagi |
| Ringkasan bulanan tidak terbuat otomatis | Generator hanya membuat bulan **tertutup** (hingga bulan lalu) dan maksimal 12 bulan ke belakang — bulan berjalan sengaja tidak dibekukan karena datanya masih berubah. Klik "Buat Ringkasan Sekarang" untuk memeriksa manual |
| Kotak verifikasi Turnstile tidak muncul di formulir kontak | `TURNSTILE_SITE_KEY` di `js/config.js` masih kosong (widget memang sengaja tidak dirender) — isi sitekey, upload ulang, Ctrl+Shift+R. Bila sudah terisi tapi kotak tak kunjung selesai: domain situs belum terdaftar di konfigurasi Turnstile Cloudflare |

# Verifikasi Produksi — Aplikasiku.nd v1.12.1

Checklist resmi untuk tahap **deploy & verifikasi produksi**.
Cocokkan setiap butir sebelum mengumumkan rilis ke publik.
Prinsip: tidak ada butir yang boleh dilewati — setiap butir pernah
menjadi sumber insiden nyata pada versi sebelumnya (lihat CHANGELOG).

---

## 1. Pra-Deploy (kode & konfigurasi)

- [ ] `js/config.js` berisi `SUPABASE_URL` + `SUPABASE_ANON_KEY`
      produksi (ANON key — **bukan** service_role) dan `SITE_URL`
      domain final (cth. `https://aplikasikund.com/`).
- [ ] `package.json` dan indikator versi panel admin menyebut versi
      rilis yang sama (cth. `1.12.1`); `sw.js` `CACHE =
      "aplikasiku-nd-v1.12.1"`; aset yang berubah ber-`?v=1.12.1`
      (config/core/admin-settings) — aset lain boleh tetap.
- [ ] `npm run lint` lulus tanpa kesalahan sintaks.
- [ ] `npx playwright test` lulus 21/21 (lihat bagian 4).
- [ ] CHANGELOG 1.12.1 tercatat; `sitemap.xml` `<lastmod>` sesuai
      tanggal rilis.
- [ ] **Cadangan data sebelum deploy** — Admin > Pengaturan Website >
      tab *Data & Cadangan* > "Ekspor Semua Data (JSON)". Simpan
      berkas di penyimpanan TERPISAH (bukan hanya komputer ini).

## 2. Database & SQL (Supabase SQL Editor)

Jalankan berkas berikut bila belum pernah dijalankan pada proyek
Supabase tujuan (semua aman diulang):

| Urut | Berkas | Tujuan |
| --- | --- | --- |
| 1 | `sql/supabase-schema.sql` | Skema, tabel, RLS, trigger dasar |
| 2 | `sql/perbaikan-policy.sql` | RLS v2 (policy yang hilang) |
| 3 | `sql/perbaikan-inquiry.sql` | Policy insert inquiry (anon) |
| 4 | `sql/tambah-demo.sql` | Tabel `app_demos` |
| 5 | `sql/webhook-inquiry.sql` | Webhook pg_net → email notifikasi |
| 6 | `sql/realtime-dashboard.sql` | Realtime grafik dashboard |
| 7 | `sql/notifikasi-ringkasan.sql` | **v1.10** — Notifikasi + ringkasan bulanan (2 tabel, trigger, realtime); sejak **v1.11.1** memasang GRANT eksplisit + pemilik `postgres` |
| 8 | `sql/perbaikan-ringkasan.sql` | **v1.11.1** — Perbaikan "permission denied for table monthly_summaries/notifications" (pemilik, GRANT, RLS, trigger, realtime; laporan OK/GAGAL per langkah) |
| 9 | `sql/peningkatan-v1.12.sql` | **v1.12** — Tata kelola: peran admin (superadmin/editor + RPC tim), audit trail 9 tabel, anti-spam inquiries, `follow_ups.due_at`, moderasi testimoni, retensi audit |

> Catatan v1.11: tidak ada file SQL baru. Kunci seed `stats_users` /
> `stats_projects` dihapus dari `supabase-schema.sql` (statistik
> beranda kini otomatis); kunci lama di database produksi cukup
> dibiarkan — tidak terpakai dan tidak berbahaya.
> Catatan v1.11.1: `perbaikan-ringkasan.sql` hanya perlu dijalankan bila
> panel Ringkasan Bulanan/lonceng menampilkan "permission denied for
> table ..." — aman dijalankan berulang dan tidak mengubah data.
> Catatan v1.12.1: **tidak ada file SQL baru** — rilis ini murni OPS
> (workflow backup, telemetri, tab pemantauan panel).

- [ ] Verifikasi publication (kueri verifikasi ada di bagian bawah
      `realtime-dashboard.sql`) memuat 6 tabel, DAN verifikasi di
      bagian 5 `notifikasi-ringkasan.sql` memuat `notifications` +
      `monthly_summaries`.
- [ ] Trigger notifikasi teruji: jalankan blok "Uji trigger" pada
      bagian 5 `notifikasi-ringkasan.sql` — 1 baris notifications
      muncul, lalu hapus baris uji.
- [ ] User admin ada di Authentication > Users (email terkonfirmasi)
      DAN tercatat di tabel `public.admins` (trigger otomatis hanya
      menjangkau user yang dibuat SETELAH skema dijalankan).
- [ ] Bucket storage publik `media` ada (upload logo/thumbnail).

## 3. Server & Secrets (Edge Function notifikasi + GitHub Actions)

- [ ] `supabase functions deploy inquiry-notify` telah dijalankan.
- [ ] Secrets terpasang: `RESEND_API_KEY`, `NOTIFY_EMAIL`,
      `WEBHOOK_SECRET`, `TURNSTILE_SECRET_KEY`, `FROM_EMAIL`,
      `SITE_URL` (lihat docs/PANDUAN-LENGKAP.md Bagian 12).
- [ ] Setelah fungsi terbukti menerima inquiry, jalankan
      `sql/opsional-kunci-inquiry.sql` untuk menutup insert anon
      langsung (pintu masuk tunggal via Edge Function).
- [ ] **Secret cadangan (v1.12.1)**: repo GitHub → Settings → Secrets
      and variables → Actions → `SUPABASE_DB_URL` diisi URI
      **Session pooler** Supabase (password asli, tanpa
      `[YOUR-PASSWORD]`); uji dengan tombol "Run workflow" di tab
      Actions → workflow hijau + artifact `cadangan-database-…`.
- [ ] **Secret pemantauan (v1.12.1)**: `SENTRY_DSN` di
      `js/config.js` diisi DSN dari sentry.io (project platform
      JavaScript) — verifikasi lewat tombol "Kirim error uji" di
      Admin → Pengaturan → Cadangan & Pemantauan.
- [ ] **Uptime (opsional)**: monitor HTTP beranda dibuat di
      uptimerobot.com (interval 5 menit).

## 4. Pengujian Lokal Sebelum Push

```bash
npm run lint          # sintaks seluruh modul JS
npm run serve         # http://localhost:8901
npx playwright test   # 21 uji browser (beranda..cadangan & pemantauan)
```

- [ ] Semua 21 uji lulus pada Mode Demo (stub `config.js` bila perlu).
- [ ] Cek manual `admin.html` (Mode Demo): login `admin@aplikasiku.nd`
      / `demo1234` → Dashboard menampilkan 4 grafik + indikator
      "Auto-refresh 60 dtk" + tombol Muat Ulang berfungsi.
- [ ] Lonceng notifikasi menampilkan badge > 0; dropdown terbuka;
      "Tandai semua dibaca" menghilangkan badge (v1.10).
- [ ] Menu "Ringkasan Bulanan" terisi riwayat otomatis (bulan-bulan
      data demo) + tombol "Ekspor CSV Semua" mengunduh berkas (v1.10).
- [ ] Admin > Aplikasi → "Ekspor CSV" mengunduh berkas dengan header
      13 kolom; Admin > Pengaturan → tab Data & Cadangan → ekspor JSON
      memuat 11 kunci tabel pada `data`.
- [ ] **v1.11** — Admin > Manajemen Kategori: klik angka kolom "Jml
      Aplikasi" (atau ikon mata) → modal berisi daftar aplikasi
      kategori tersebut (nama, status, harga, dilihat) dan tertutup
      rapi via Tutup/Esc.
- [ ] **v1.11** — Beranda menampilkan statistik otomatis (Total
      Aplikasi, Total Kategori, Proyek Selesai, Total Dilihat) dengan
      catatan kejujuran; chip hero berangka nyata; TIDAK ada lagi
      teks "1.500+ Pengguna" / "120+ Proyek".
- [ ] **v1.12.1** — Admin > Pengaturan > tab *Cadangan & Pemantauan*:
      badge Sentry & analitik jujur (Aktif/Nonaktif sesuai config.js);
      tombol "Kirim error uji" memberi toast arahan saat Nonaktif dan
      mengirim event saat Aktif; panduan `SUPABASE_DB_URL` terbaca.

## 5. Deploy

Cloudflare Pages (utama — `_headers` aktif):

```bash
git add -A && git commit -m "v1.11.0: view aplikasi per kategori + statistik beranda jujur otomatis"
git push origin main   # Pages membangun otomatis dari folder app/
```

Vercel (alternatif — `vercel.json`):

```bash
npx vercel --prod
```

- [ ] Build sukses tanpa berkas hilang (bandingkan daftar PRECACHE
      `sw.js` dengan isi folder).
- [ ] Buka `https://<domain>/sw.js` — pastikan berisi
      `aplikasiku-nd-v1.12.1` (bukan versi lama yang ter-cache CDN).

## 6. Verifikasi Pasca-Deploy (smoke test di domain produksi)

### Fungsi inti
- [ ] Beranda memuat kartu katalog (data Supabase, bukan demo).
- [ ] Katalog: pencarian & filter berfungsi; halaman detail terbuka.
- [ ] Formulir kontak kirim sukses; email notifikasi masuk ke kotak
      masuk admin; widget Turnstile tampil & memverifikasi.
- [ ] Admin: login, dashboard menampilkan **"Realtime aktif"** — kirim
      satu inquiry uji dari browser lain dan pastikan grafik berubah
      TANPA memuat ulang halaman (verifikasi inti v1.9).
- [ ] **Notifikasi v1.10**: inquiry uji yang sama menaikkan badge
      lonceng + toast; dropdown memuat notifikasi "Permintaan
      konsultasi baru" (trigger DB teruji di bagian 2); ubah satu
      status prospek menjadi Deal → notifikasi "Prospek Deal!".
- [ ] **v1.11**: statistik beranda produksi sesuai isi katalog
      Supabase (bandingkan angka dengan jumlah baris tabel
      applications/categories) — bukti kejujuran data bagi pelanggan.
- [ ] **Ringkasan v1.10**: menu Ringkasan Bulanan menampilkan riwayat
      snapshot; "Ekspor CSV Semua" mengunduh berkas dengan header
      10 kolom; kartu Bulan Berjalan menampilkan delta vs bulan lalu.
- [ ] Ekspor CSV Aplikasi & Prospek di domain produksi menghasilkan
      berkas benar; ekspor JSON cadangan berisi data Supabase nyata
      (11 tabel).

### Keamanan & header
- [ ] `curl -sI https://<domain>/ | grep -i "x-frame-options\|strict-transport"` —
      header keamanan v1.7 terkirim.
- [ ] Coba buka admin.html tanpa login → dialihkan ke login.html.
- [ ] Pastikan TIDAK ADA service_role key pada berkas publik
      (hanya anon key di config.js).

### SEO & PWA
- [ ] `https://<domain>/sitemap.xml` memuat domain final; robots.txt
      mengizinkan.
- [ ] Lighthouse (Chrome DevTools) → PWA "Installable", tanpa 404
      manifest/ikon.
- [ ] Install PWA di Android (maskable icon tampil utuh) & iOS
      (apple-touch-icon).

### Kinerja
- [ ] Muat ulang keras (Ctrl+Shift+R) beranda < 3 detik pada 4G.
- [ ] Tidak ada error console; tidak ada permintaan merah pada tab
      Network (CDN font/FA/Supabase tercapai).

## 7. Pasca-Rilis

- [ ] Monitoring: cek Logs Edge Function + Database Supabase 1x24 jam
      setelah rilis; bila `SENTRY_DSN` aktif, cek Issues Sentry
      (error produksi muncul otomatis); UptimeRobot memantau situs.
- [ ] Cadangan mingguan OTOMATIS aktif (secret `SUPABASE_DB_URL` +
      workflow hijau — docs/DR-BCP.md §3.1); cadangan JSON mingguan
      dari panel (tab Data & Cadangan) tetap dijaga sebagai cadangan
      kedua.
- [ ] Catat hasil verifikasi ini (tanggal, penguji, catatan) pada
      CHANGELOG atau repo docs — jejak audit rilis.

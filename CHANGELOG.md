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

## [1.12.1] — 2026-12-24 — Aktivasi Cadangan Otomatis & Pemantauan Error (OPS)

### Ditambahkan
- **Tab "Cadangan & Pemantauan" di Pengaturan Website** — satu tempat
  untuk memastikan semua perlindungan OPS: status **Sentry**
  (Aktif/Nonaktif, sesuai `SENTRY_DSN` di js/config.js) dengan tombol
  **"Kirim error uji"** (mengirim event info ke Sentry bila aktif —
  cek sentry.io → Issues dalam ±30 detik; memberi panduan bila belum),
  status analitik Umami/Plausible, panduan 3 langkah aktivasi
  **cadangan mingguan GitHub Actions** (secret `SUPABASE_DB_URL` dari
  URI Session pooler), petunjuk monitor uptime, dan pengingat drill
  restore kuartalan. Tab hanya menampilkan status & panduan — tidak
  menulis database, aman untuk semua peran.

### Diperbaiki
- **Workflow backup diperkuat sebelum dipakai di produksi.**
  `.github/workflows/backup.yml` kini: memvalidasi secret (gagal cepat
  dengan petunjuk bila kosong), **memperingatkan koneksi langsung
  `db.<ref>.supabase.co`** (project Supabase baru IPv6-only — runner
  GitHub Actions tidak punya IPv6 → dump pasti gagal "Network is
  unreachable"; instruksi memakai URI **Session pooler**), uji koneksi
  `psql` dengan 3 kemungkinan penyebab bila gagal, memasang
  postgresql-client versi terbaru via PGDG (mencegah pg_dump menolak
  server yang lebih baru), gzip dump penuh, **pemeriksaan kewarasan**
  (ukuran + jumlah tabel + blok data COPY), ringkasan isi cadangan di
  halaman run (GitHub Step Summary) berikut perintah pemulihan, dan
  artifact berisi `cadangan-*.sql.gz` + `skema-*.sql` (retensi 90 hari).
- **Label rilis Sentry tidak lagi tertinggal** saat versi naik:
  `release` kini diambil dari `APP_VERSION` di js/config.js (kunci baru),
  bukan teks keras.

### Diubah
- **Dokumen cadangan menemani aktivasi**: docs/DR-BCP.md — bagian 3.1
  kini "Mingguan OTOMATIS via GitHub Actions" (3 langkah aktivasi +
  alasan pooler), drill restore kuartalan memakai artifact, Skenario C
  memulihkan dari `pg_dump` sekali jalan; VERIFIKASI-PRODUKSI.md —
  checklist secret cadangan/pemantauan + smoke test tab baru;
  PANDUAN-LENGKAP.md §18.7–18.8 diperluas.
- Cache service worker & `?v=` dinaikkan ke `1.12.1` untuk aset yang
  berubah (config.js, core.js, admin-settings.js di 13 halaman);
  meta cadangan JSON ikut `1.12.1`.
- Uji Playwright: #8 memegang versi baru; **Uji #21** — tab Cadangan &
  Pemantauan (badge jujur Nonaktif saat belum dikonfigurasi, panduan
  secret lengkap: SUPABASE_DB_URL / Session pooler / Run workflow /
  sentry.io, tombol uji error tanpa Sentry memberi arahan tanpa crash).

## [1.12.0] — 2026-12-24 — Tata Kelola & Pertumbuhan (10 rekomendasi lanjutan)

### Ditambahkan
- **Log Aktivitas (audit trail)** — tabel `audit_log` + trigger server pada
  9 tabel (kategori, aplikasi, prospek, follow-up, testimoni, FAQ, artikel,
  pengaturan, tim admin): siapa, kapan, baris apa, dan kolom apa yang
  berubah (nilai dulu → sesudah). Seksi baru "Log Aktivitas" di panel
  (cari, filter aksi/tabel, ekspor CSV, pembersihan log >90 hari khusus
  superadmin). Kiriman formulir publik tercatat sebagai `(publik)`.
  Mode Demo menulis jejak setara di data layer demo.
- **Peran admin: Superadmin vs Editor** — kolom `admins.role` +
  `is_superadmin()`; tab baru "Tim Admin" (Pengaturan Website): daftar
  admin, ubah peran, tambah via email (akun harus sudah mendaftar),
  hapus — dengan penjaga "minimal satu superadmin" dan "tidak dapat
  menurunkan/hapus diri sendiri" di RPC server. Editor dibatasi di RLS:
  boleh menambah/mengubah, tidak boleh menghapus data, menulis
  pengaturan, atau mengelola tim; panel menyembunyikan/menandai aksi
  terkait (lencana peran di bilah pengguna).
- **Anti-spam level database** — trigger BEFORE INSERT pada `inquiries`:
  menolak duplikat konten dalam 10 menit, maks 5 permintaan/jam per
  pengirim, dan rem mendesak 30/jam global — bekerja walau bot melewati
  Turnstile/Edge Function (pesan penolakan berbahasa Indonesia).
- **Kanban pipeline prospek** — tampilan baru di Manajemen Prospek:
  5 kolom status, seret-letakkan kartu untuk pindah status (plus tombol
  panah), badge follow-up jatuh tempo pada kartu & tabel.
- **Jatuh tempo follow-up + pengingat otomatis** — kolom `follow_ups.due_at`;
  formulir follow-up kini punya kolom jatuh tempo; saat panel dibuka
  dibuat 1 notifikasi ringkas per hari bila ada follow-up telat/H-3.
- **Moderasi testimoni** — kolom `testimonials.approved`; formulir baru
  "Bagikan Pengalaman Anda" di halaman Kontak (kiriman dipaksa
  `approved=false` oleh kebijakan RLS + validasi panjang); tabel
  testimoni admin menampilkan badge Menunggu/Disetujui + tombol setujui;
  tampilan publik hanya memuat yang aktif + disetujui.
- **Unduh sitemap.xml & feed.xml dari data nyata** (Seksi Artikel) —
  XML dirakit dari kategori/aplikasi/artikel terkini untuk diunggah ke
  root situs; tag RSS autodiscovery ditambahkan di beranda & blog.
- **Analitik & pemantau error opsional** — kunci `ANALYTICS_SRC` /
  `ANALYTICS_WEBSITE_ID` (Umami/Plausible) dan `SENTRY_DSN` di
  js/config.js; tanpa konfigurasi tidak ada permintaan jaringan sama sekali.
- **Backup otomatis mingguan** — workflow baru
  `.github/workflows/backup.yml` (pg_dump Minggu 08.00 WIB, artifact
  retensi 90 hari + dump skema terpisah); panduan aktivasi satu secret.
- **Uji Playwright #16–#20**: log aktivitas, tim admin, kanban,
  moderasi testimoni publik→setujui, unduh feed/sitemap.

### Diperbaiki
- Statistik beranda & pengaturan kini sama-sama jujur: tab SEO tidak
  mengizinkan editor mengubah pengaturan (konsisten RLS v1.12).

### Diubah
- Cache service worker & `?v=` dinaikkan ke `1.12` untuk seluruh aset
  yang berubah; versi cadangan JSON meta kini `1.12.0`.
- SQL baru: `sql/peningkatan-v1.12.sql` (idempoten, laporan OK/GAGAL
  per langkah, verifikasi + rollback di bagian akhir).

## [1.11.1] — 2026-12-24 — Perbaikan "permission denied for table monthly_summaries"

### Diperbaiki
- **Root cause ditangani di SQL.** Berkas baru `sql/perbaikan-ringkasan.sql`
  memperbaiki error *"Gagal memuat ringkasan — permission denied for table
  monthly_summaries"* (dan versi `notifications`-nya): tabelnya ada, tetapi
  peran `anon`/`authenticated` tidak mendapat hak akses (GRANT) — lazim di
  Supabase bila SQL dieksekusi lewat sesi peran `supabase_admin` sehingga
  default privileges tidak terpasang. Skrip memulihkan pemilik tabel ke
  `postgres`, memasang GRANT SELECT/INSERT/UPDATE/DELETE untuk kedua tabel,
  memperbarui default privileges, memastikan RLS + 6 kebijakan, trigger
  notifikasi, dan pendaftaran realtime — setiap langkah dilaporkan
  "OK/GAGAL" terpisah dan aman dijalankan berulang (pola sama dengan
  `sql/perbaikan-policy.sql` v2).
- **`sql/notifikasi-ringkasan.sql` kini mandiri GRANT** — berkas migrasi
  asli juga memasang GRANT eksplisit + pemilik `postgres`, sehingga
  pemasangan baru tidak dapat mengulang masalah yang sama.

### Diubah
- **Pesan galat panel yang mengarahkan, bukan sekadar merah.** Ringkasan
  Bulanan dan dropdown lonceng kini membedakan dua kondisi: tabel *belum
  ada* (arah ke `notifikasi-ringkasan.sql`) vs tabel *ada tetapi GRANT
  kurang* (arah ke `perbaikan-ringkasan.sql`), lengkap dengan instruksi
  muat ulang Ctrl+Shift+R — alih-alih menampilkan teks mentah
  "permission denied".
- Cache service worker & `?v=` dinaikkan ke `1.11.1` (hanya
  `admin.html`, `admin-notifikasi.js`, `admin-ringkasan.js` yang berubah).
- Uji Playwright #8 (PWA) disesuaikan ke aset `?v=1.11.1` — seluruh
  15 uji hijau.

## [1.11.0] — 2026-12-24 — View Aplikasi per Kategori & Statistik Beranda yang Jujur

### Ditambahkan
- **View "Lihat Aplikasi" pada Admin > Manajemen Kategori.** Setiap
  baris kategori kini punya tombol ikon mata, dan angka pada kolom
  *Jml Aplikasi* ikut bisa diklik — keduanya membuka **modal daftar
  aplikasi yang benar-benar ada** di kategori tersebut: thumbnail,
  nama, badge unggulan/demo terpasang, status, harga, dan jumlah
  dilihat. Modal menampilkan deskripsi kategori, jumlah aplikasi
  terdaftar di kaki modal, tautan langsung "kelola di Manajemen
  Aplikasi" (#/aplikasi), dan dapat ditutup via tombol Tutup, klik
  di luar modal, atau **Esc**. Kategori tanpa aplikasi menampilkan
  keadaan kosong yang jelas. Data aplikasi dimuat sekali bersama
  kategori (satu `Promise.all`), bekerja identik pada Mode Demo dan
  Supabase.
- **Catatan kejujuran statistik di beranda** — di bawah kartu
  statistik kini berbunyi: *"Semua angka dihitung otomatis dari
  katalog & penggunaan nyata — diperbarui sendiri, bukan angka
  hiasan."* (CSS `.stats__note` baru).
- **Uji Playwright ke-15**: modal "Lihat Aplikasi" — angka kategori
  bisa diklik, tabel terisi baris nyata, kaki modal mencantumkan
  jumlah, tutup via tombol & Esc; ditambah asersi statistik jujur
  pada Uji 1 (keempat kartu terisi, chip hero berangka, teks
  "1.500+ Pengguna" / "120+ Proyek" tidak boleh ada lagi).

### Diubah
- **Statistik beranda kini 100% JUJUR (dihitung dari data nyata).**
  Kartu *Total Pengguna* (sebelumnya angka manual `1500` tanpa
  bukti) diganti **Total Dilihat** — akumulasi `view_count` nyata
  seluruh aplikasi. Kartu *Proyek Selesai* (sebelumnya angka manual
  `120`) kini **dihitung otomatis** = jumlah aplikasi berstatus
  "Tersedia" (satu aplikasi selesai = satu proyek). *Total Aplikasi*
  dan *Total Kategori* tetap dihitung dari katalog. Dua chip di hero
  visual (sebelumnya "1.500+ Pengguna" / "120+ Proyek" statis) kini
  diisi JS dengan angka katalog nyata: "N Aplikasi — siap pakai &
  teruji" dan "M Kategori — beragam bidang & jenis sistem".
- **Admin > Pengaturan Website**: kolom angka manual *"Statistik:
  Total Pengguna"* dan *"Statistik: Total Proyek Selesai"* DIHAPUS
  dari tab SEO (label tab kini "SEO"), diganti catatan bahwa
  statistik beranda dihitung otomatis dari katalog — tidak ada lagi
  celah menampilkan angka yang tidak bisa dibuktikan.
- `js/demo-data.js` & `sql/supabase-schema.sql`: kunci seed
  `stats_users` / `stats_projects` dihapus. Kunci lama yang tersisa
  di database produksi hanya tidak terpakai (tidak berbahaya).
- Versi aset `?v=1.10` → `?v=1.11` di seluruh halaman; cache service
  worker naik ke `aplikasiku-nd-v1.11`; indikator versi panel admin →
  v1.11.0; `package.json` → 1.11.0; meta cadangan JSON → 1.11.0;
  `js/admin-dashboard.js` → v1.11, `js/admin-settings.js` → v1.11,
  `js/page-home.js` → v1.11.

## [1.10.0] — 2026-12-24 — Notifikasi Dashboard & Ringkasan Bulanan Otomatis

### Ditambahkan
- **Pusat notifikasi dashboard (lonceng).** Tombol lonceng baru pada
  bilah atas panel admin dengan **badge jumlah belum dibaca** (maks
  "99+"), dropdown daftar notifikasi lengkap dengan ikon per tipe,
  waktu relatif ("2 jam lalu"), penanda titik biru untuk yang belum
  dibaca, aksi per item (klik = tandai dibaca + langsung menuju seksi
  terkait; hapus satu), **"Tandai semua dibaca"**, dan **"Hapus yang
  sudah dibaca"** (dengan modal konfirmasi). Dropdown tutup saat klik
  di luar / tekan **Esc**; animasi lonceng bergetar saat notifikasi
  baru tiba (menghormati `prefers-reduced-motion`).
- **Sumber notifikasi otomatis.** (1) *Prospek baru masuk* — inquiry
  baru menimbulkan notifikasi "Permintaan konsultasi baru";
  (2) *Prospek Deal!* — perubahan status menjadi Deal menimbulkan
  notifikasi; (3) *Ringkasan bulanan otomatis* — setiap kali
  ringkasan baru dibuat; (4) *sistem* — info umum. Pada **Mode
  Supabase** notifikasi inquiry/deal dibuat oleh **TRIGGER database**
  (`sql/notifikasi-ringkasan.sql`, security definer) sehingga tetap
  tercatat walau dashboard ditutup — pengunjung anon tetap tidak bisa
  menyuntik notifikasi (tidak ada policy insert anon). Pada **Mode
  Demo** penyuntikan dilakukan lapisan data (localStorage).
- **Notifikasi REALTIME.** Langganan `postgres_changes` tabel
  `notifications` baru: baris yang masuk langsung menaikkan badge,
  menampilkan toast, dan menggoyangkan lonceng TANPA memuat ulang.
  Mode Demo memakai event `storage` (sinkron antar-tab peramban).
  Nama channel realtime kini **unik per langganan** agar modul
  dashboard & notifikasi dapat berlangganan bersamaan tanpa konflik.
- **Panel "Notifikasi Terbaru" pada Dashboard** (menggantikan baris
  tunggal Aktivitas): 6 notifikasi terakhir dengan penanda belum
  dibaca + tombol "Lihat Semua" yang membuka pusat notifikasi.
- **Ringkasan bulanan OTOMATIS.** Setiap panel admin dibuka, generator
  menghitung ringkasan seluruh bulan *tertutup* (hingga bulan lalu,
  maks 12 bulan) yang belum tersimpan — langsung dari data nyata
  inquiries/applications/follow_ups — lalu menyimpannya sebagai
  snapshot `monthly_summaries` dan menimbulkan SATU notifikasi.
  Metrik per bulan: Prospek Masuk, Deal, Konversi (%), Follow-up,
  Aplikasi Baru, Aplikasi Diperbarui, Kebutuhan Teratas + komposisi
  status di kolom `detail` (jsonb).
- **Seksi menu baru "Ringkasan Bulanan"** (ikon kalender): (1) kartu
  bulan *berjalan* dengan data LANGSUNG + delta naik/turun vs bulan
  lalu; (2) panel sorotan ringkasan bulan lalu berisi narasi siap
  salin ("Salin Teks Ringkasan" ke clipboard) + tombol Ekspor CSV;
  (3) tabel riwayat seluruh snapshot tersimpan + modal detail (status
  breakdown, aplikasi baru terpopuler) + tombol **"Buat Ringkasan
  Sekarang"** (pemeriksaan manual) + **"Ekspor CSV Semua"** (BOM
  UTF-8, pemisah titik-koma — format Excel Indonesia).
- **`sql/notifikasi-ringkasan.sql`** (AMAN diulang): tabel
  `notifications` + `monthly_summaries` (periode unik), RLS hanya
  admin, trigger notifikasi inquiry/deal, penggabungan ke publication
  `supabase_realtime` + replica identity full, blok verifikasi &
  rollback. Tanpa SQL ini admin masih bisa login — seksi menampilkan
  petunjuk, bukan crash.
- **Cadangan JSON kini memuat 11 tabel** — tambah `notifications` dan
  `monthly_summaries`. Pembacaan tabel dibuat tahan-gagal: tabel yang
  belum ada tidak menggagalkan cadangan.
- **Uji Playwright baru (kini 14)**: (13) pusat notifikasi — badge,
  dropdown, tandai semua dibaca; (14) ringkasan bulanan — generator
  otomatis mengisi riwayat, narasi, ekspor CSV.

### Diubah
- `js/supabase.js`: API baru kedua mode — `getNotifications`,
  `getUnreadCount`, `createNotification`, `markNotificationRead`,
  `markAllNotificationsRead`, `deleteNotification`,
  `deleteReadNotifications`, `getMonthlySummaries`,
  `upsertMonthlySummary`; Mode Demo menambah migrasi tabel
  `notifications` + `monthly_summaries` dan kaitan notifikasi pada
  `createInquiry`/`updateInquiry`.
- `js/admin-dashboard.js`: render dashboard memuat panel notifikasi;
  header versi v1.10.
- Versi aset `?v=1.9` → `?v=1.10` di seluruh halaman; cache service
  worker naik ke `aplikasiku-nd-v1.10` (+ precache
  `js/admin-notifikasi.js`, `js/admin-ringkasan.js`); indikator versi
  panel admin → v1.10.0; `package.json` → 1.10.0; meta cadangan JSON →
  1.10.0; `sitemap.xml` lastmod → 2026-12-24.

## [1.9.0] — 2026-12-24 — Grafik Statistik Realtime & Ekspor Lengkap

### Ditambahkan
- **Grafik statistik dashboard yang mengikuti data REALTIME.** Panel
  "Grafik Statistik" baru pada Admin > Dashboard memuat 4 grafik SVG
  murni (tanpa pustaka eksternal, tetap berjalan pada Mode Demo
  `file://`): (1) *Prospek per Bulan* — batang vertikal 6 bulan
  terakhir; (2) *Status Prospek* — donat + legenda persentase; (3)
  *Aplikasi per Kategori* — batang horizontal; (4) *Aplikasi
  Terpopuler* — batang horizontal berdasarkan `view_count`.
- **Mode realtime sungguhan (Supabase Realtime).** `DB.subscribeRealtime`
  berlangganan `postgres_changes` untuk tabel inquiries, applications,
  categories, testimonials, faqs, posts — setiap perubahan data
  menyegarkan kartu statistik, grafik, dan tabel dashboard TANPA memuat
  ulang halaman. Penanda status hijau "Realtime aktif" / oranye
  "Auto-refresh 60 dtk" tampil pada kepala panel. `sql/realtime-
  dashboard.sql` (AMAN diulang) menggabungkan 6 tabel ke publication
  `supabase_realtime` + `replica identity full` — WAJIB dijalankan di
  Supabase SQL Editor, karena secara bawaan publication kosong dan
  berlangganan tanpa langkah ini tidak menerima event apa pun. Event
  menghormati RLS: hanya admin yang menerima baris inquiries.
- **Jaring pengaman pembaruan**: polling 60 detik otomatis (dimatikan
  selagi langganan SUBSCRIBED, menyala lagi pada CHANNEL_ERROR/TIMED
  OUT/CLOSED), tombol "Muat Ulang" manual, dan teks "Diperbarui
  HH:MM:SS". Mode Demo memakai polling karena tidak ada server.
- **Ekspor CSV pada Admin > Aplikasi.** Tombol "Ekspor CSV" mengunduh
  seluruh aplikasi yang cocok dengan pencarian aktif sebagai
  `aplikasi-aplikasikund-<tanggal>.csv` (13 kolom: nama, kategori,
  status, tipe harga, harga, unggulan, demo terpasang, data contoh,
  jumlah dilihat, slug, URL publik, deskripsi singkat, tanggal dibuat).
  Memakai helper `exportCSV` v1.8 (BOM UTF-8, CRLF, pemisah
  titik-koma). Penyusun baris diekspor sebagai
  `APND.admin.buildAppsExportRows()` agar dapat diuji.
- **Tab "Data & Cadangan" pada Admin > Pengaturan Website.** Tombol
  "Ekspor Semua Data (JSON)" mengunduh SELURUH isi database (kategori,
  aplikasi, demo terpasang, prospek, follow-up, testimoni, FAQ, artikel,
  pengaturan) sebagai `cadangan-aplikasikund-<tanggal>.json` lengkap
  dengan meta (mode, waktu, akun) — cadangan DR/BCP satu klik tanpa
  baris perintah, memakai `DB.fetchTable()` baru; akses tetap dijaga
  RLS. Panduan rutinitas tertaut ke docs/DR-BCP.md.
- **`docs/VERIFIKASI-PRODUKSI.md`** — checklist deploy + verifikasi pasca
  deploy (fungsi, SQL, keamanan, SEO, PWA, kinerja) untuk tahap rilis.
- **Uji Playwright baru** (kini 12): (10) dashboard memuat 4 grafik +
  kartu statistik terisi; (11) ekspor CSV aplikasi — builder + unduhan
  nyata dengan nama berkas & header benar; (12) cadangan JSON — helper
  `fetchTable` mengembalikan seluruh tabel demo & format meta benar.

### Diubah
- `js/admin-dashboard.js` ditulis ulang: render terbagi kerangka ->
  `loadAndPaint()` agar refresh realtime tidak mem-flash skeleton;
  langganan/polling dibersihkan tiap render (tanpa kebocoran channel).
- `js/supabase.js`: tambah `subscribeRealtime`, `unsubscribeRealtime`,
  `fetchTable` pada KEDUA mode (Supabase + Demo).
- Versi aset `?v=1.8` → `?v=1.9` di seluruh halaman; cache service
  worker naik ke `aplikasiku-nd-v1.9` (+ precache `js/charts.js`);
  indikator versi panel admin → v1.9.0; `package.json` → 1.9.0.

## [1.8.0] — 2026-12-24 — Ekspor Prospek, Mode Offline & Data Demo Lengkap

### Ditambahkan
- **Ekspor CSV pada Admin > Prospek.** Tombol "Ekspor CSV" mengunduh
  seluruh baris yang cocok dengan filter aktif (pencarian + status) —
  bukan hanya yang terlihat di layar — sebagai berkas
  `prospek-aplikasikund-<tanggal>.csv`. Berkas memakai BOM UTF-8, akhir
  baris CRLF, dan pemisah titik-koma agar terbuka rapi langsung di
  Excel Indonesia (koma tak bisa jadi pemisah karena dipakai tanda
  desimal); nilai berisi koma/quote/baris baru otomatis dikutip sesuai
  aturan CSV. Helper `APND.admin.exportCSV()` bersifat umum di
  `admin-core.js` sehingga modul lain dapat memakainya.
- **Data contoh prospek untuk Mode Demo** — 4 inquiry (sekolah, yayasan,
  CV, koperasi; status Baru/Dihubungi/Negosiasi/Deal) + 3 riwayat
  follow-up. Sebelumnya dashboard dan modul Prospek selalu kosong saat
  Mode Demo sehingga alur CRM tidak bisa dicoba calon pengelola.
- **Halaman offline** (`offline.html`, standar PWA): ditampilkan service
  worker saat navigasi gagal karena koneksi terputus dan halaman tidak
  ada di cache — menggantikan 404.html pada kasus itu (respons 404
  sungguhan dari hosting tetap ditampilkan apa adanya). Halaman berdiri
  sendiri (CSS inline, ikon SVG inline, tanpa CDN/font/JS eksternal),
  menyediakan tombol Coba Lagi + Buka Halaman Tersimpan, dan **kembali
  otomatis** saat koneksi pulih (indikator status online/offline dengan
  `aria-live`). Terdaftar di PRECACHE service worker.
- **Uji Playwright baru** (`tests/standar.spec.js`, kini 9 uji): (7)
  halaman legal tampil + tautan footer; (8) berkas offline.html tersaji
  dan terdaftar di precache SW versi baru; (9) ekspor CSV menghasilkan
  unduhan dengan nama, header, dan isi yang benar (diauji langsung pada
  helper di browser sungguhan).
- **Preconnect CDN** `cdnjs.cloudflare.com` (Font Awesome) dan
  `cdn.jsdelivr.net` (supabase-js) pada semua halaman yang memakainya —
  koneksi ke CDN mulai dibangun lebih awal (perf).

### Diubah
- Versi aset `?v=1.7` → `?v=1.8` di seluruh halaman; cache service
  worker naik ke `aplikasiku-nd-v1.8` (precache + offline.html); indikator
  versi panel admin → v1.8.0; `package.json` → 1.8.0; `<lastmod>`
  sitemap → 2026-12-24.

## [1.7.0] — 2026-12-23 — Standarisasi Digital (SEO, A11Y, Keamanan, PWA)

### Diperbaiki
- **Judul halaman semuanya identik (SEO-001).** Sejak fitur SEO Title di
  Pengaturan Website diperkenalkan, `applyGlobalUI()` menimpa `<title>`
  SEMUA halaman dengan judul global — Google melihat ratusan halaman
  berjudul sama. Kini hanya beranda (data-page="home") yang memakai judul
  SEO global; halaman lain kembali memakai judul spesifik miliknya
  (cth. "Katalog Aplikasi — Aplikasiku.nd", "Tentang Kami — Aplikasiku.nd").
- **Pesan error teknis tampil ke pengunjung.** Membuka
  `demo.html?app=<teks-acak>` menampilkan `invalid input syntax for type
  uuid` mentah dari database. Halaman demo & detail kini menerjemahkannya
  menjadi pesan ramah ("Tautan demo tidak valid…") dengan tombol kembali
  ke katalog.
- **Ikon PWA `maskable-512.png` 404.** manifest.webmanifest merujuk
  `assets/img/icons/maskable-512.png` tetapi berkasnya tidak pernah ada —
  Android menyembunyikan aplikasi yang di-install tanpa ikon maskable.
  Kini dihasilkan dari logo resmi (logo 72% di kanvas navy penuh,
  aman terhadap pemotongan bentuk apapun).
- **apple-touch-icon memakai ikon 192px** — kini ikon khusus
  `apple-touch-icon.png` 180×180 sesuai standar iOS.
- **favicon.ico tidak ada** — peramban lama/solusi desktop meminta
  `/favicon.ico` dan mendapat 404. Kini tersedia (16+32+48).

### Ditambahkan
- **Halaman Syarat & Ketentuan** (`syarat-ketentuan.html`) — 12 bagian:
  definisi, ruang lingkup, aturan penggunaan demo, pemesanan & pembayaran,
  pelaksanaan proyek, garansi & dukungan, HKI, tanggung jawab pengguna,
  batasan tanggung jawab, pengakhiran, perubahan ketentuan, hukum RI.
  Tertaut di footer semua halaman, 404, dan sitemap.
- **Header keamanan standar** — `_headers` (Cloudflare Pages) dan
  `vercel.json` kini mengirim: X-Frame-Options SAMEORIGIN, nosniff,
  Referrer-Policy, Permissions-Policy, HSTS 1 tahun; plus aturan cache
  terpisah untuk aset dan `no-cache` untuk sw.js.
- **Aksesibilitas (A11Y)** — skip-link "Langsung ke konten utama" di semua
  halaman; toast diberi `aria-live`/`role=status` agar dibaca pembaca
  layar; modal konfirmasi mendukung tombol **Esc** dan jebakan fokus Tab;
  animasi `reveal` menghormati `prefers-reduced-motion` dan kini punya
  jaring pengaman: bila IntersectionObserver tidak pernah bekerja sama
  sekali, seluruh konten tetap tampil setelah 3 detik (tidak ada lagi
  bagian halaman yang hilang).
- **UX** — tombol *kembali ke atas* (muncul setelah gulir 600px, di atas
  tombol WhatsApp) dan *monitor koneksi*: toast peringatan saat internet
  terputus dan notifikasi saat pulih.
- **README.md** — ikhtisar proyek, struktur berkas, dan alur deploy cepat.
- Indikator **versi panel** di bilah bawah sidebar admin (v1.7.0).
- `sitemap.xml` memuat `<lastmod>` dan URL halaman Syarat & Ketentuan.

### Diubah
- Versi aset `?v=1.6` → `?v=1.7` di seluruh halaman; `CACHE` service
  worker naik ke `aplikasiku-nd-v1.7` dengan daftar precache baru
  (syarat-ketentuan.html, favicon.ico, apple-touch-icon, maskable-512).
- manifest.webmanifest memuat `id` unik (`/?source=pwa`) sesuai standar
  PWA agar instalasi lama dan baru teridentifikasi sebagai aplikasi sama.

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

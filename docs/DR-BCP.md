# BACKUP & DISASTER RECOVERY (BCP-001) — APLIKASIKU.ND

Dokumen ini menjawab: *apa yang dibackup, seberapa sering, bagaimana
mengembalikan, dan siapa yang melakukan* — agar data tidak hilang saat
terjadi kecelakaan (hapus tidak sengaja, akun bermasalah, migrasi salah).

## 1. Lingkup aset

| Aset | Lokasi | Hilang jika... | Risiko |
|---|---|---|---|
| Data aplikasi/kategori/prospek/artikel | Supabase Database (tabel `app_demos`, `inquiries`, `posts`, dst.) | Tabel dihapus/RLS salah pasang/akun ditutup | **Tinggi** — tidak ada salinan lain |
| Konten situs (hero, testimoni, FAQ, pengaturan) | Supabase Database + localStorage admin | Sama dengan di atas | Tinggi |
| Berkas gambar & demo | Supabase Storage (bucket thumbnail/screenshot/demo) | Bucket dihapus | Sedang |
| Kode website | Repo GitHub | Repo dihapus | Rendah (ada ZIP lokal) |
| Kredensial | `js/config.js` (anon key) + dashboard Supabase | Lupa kredensial | Rendah |

## 2. Target pemulihan

- **RPO** (batas data yang boleh hilang): maksimal **7 hari** — backup
  mingguan otomatis (GitHub Actions, v1.12.1). Bila kebetulan belum aktif,
  cadangan JSON mingguan manual menutup celah yang sama.
- **RTO** (batas waktu pulih): **1 hari kerja** — restore dari artifact
  pg_dump (SQL) atau CSV/JSON via Supabase Table Editor/SQL.

## 3. Prosedur backup

### 3.1 Mingguan OTOMATIS — GitHub Actions (v1.12.1, cara utama)

Workflow `.github/workflows/backup.yml` menjalankan `pg_dump` seluruh
database setiap **Minggu 01:00 UTC (08.00 WIB)** dan menyimpan hasilnya
sebagai artifact repo dengan **retensi 90 hari**: dump lengkap (`.sql.gz`)
+ dump skema terpisah (`.sql`), lengkap dengan pemeriksaan kewarasan
(jumlah tabel & blok data) pada halaman run.

**Aktivasi sekali saja (±5 menit):**

1. Supabase Dashboard → **Connect** → **Session pooler** → salin URI,
   ganti `[YOUR-PASSWORD]` dengan password asli.
   *Wajib pooler — koneksi langsung `db.<ref>.supabase.co` kini IPv6
   dan runner GitHub Actions tidak mendukung IPv6.*
2. Repo GitHub → Settings → Secrets and variables → Actions →
   **New repository secret** → Name: `SUPABASE_DB_URL` → isi URI tadi.
3. Uji sekali: tab **Actions** → Backup Database → **Run workflow** →
   artifact `cadangan-database-…` muncul = aktif.

Panduan yang sama juga tampil di dalam panel:
**Admin → Pengaturan Website → tab Cadangan & Pemantauan**.

### 3.2 Mingguan manual (cadangan kedua) + sebelum setiap update kode

Jalankan dari komputer apa pun yang punya `curl` (Windows: Git Bash):

```bash
SUPABASE_URL="https://xxxx.supabase.co" \
SUPABASE_SERVICE_ROLE="<service_role key — dashboard Supabase > Settings > API>" \
bash tools/backup-supabase.sh
```

Hasil: `backups/<tanggal>/app_demos.csv`, `inquiries.csv`, `posts.csv`.

Simpan hasilnya **di luar komputer yang dipakai bekerja** (Google Drive,
flashdisk, dsb.). Prinsip 3-2-1: 3 salinan, 2 media, 1 di tempat lain.

### 3.3 Bulanan — Storage + retensi

1. Supabase Dashboard → **Storage** → unduh folder bucket (atau minimal
   folder yang berubah bulan itu).
2. Jalankan `sql/retensi-data.sql` di SQL Editor (setelah backup selesai)
   untuk membersihkan data kontak yang lewat 24 bulan — kewajiban
   Kebijakan Privasi.

### 3.4 Kuartalan — uji restore (drill)

Unduh artifact backup mingguan terbaru (tab Actions repo), pulihkan ke
**project Supabase uji**, lalu hitung jumlah tabel & barisnya cocok dengan
ringkasan pada halaman run. Bila workflow belum aktif, uji 1 tabel CSV
seperti dulu. Uji dianggap lulus bila jumlah tabel/baris cocok dan beberapa
baris acak terbaca benar. Catat tanggal uji di bawah.

**Log uji restore:** (isi setiap kali selesai)

| Tanggal | Sumber (artifact/CSV) | Hasil | Oleh |
|---|---|---|---|
| — | — | — | — |

## 4. Prosedur pemulihan (disaster)

**Skenario A — tabel/isi data hilang (struktur masih ada):**

1. SQL Editor → jalankan untuk tabel terkait:
   `DELETE FROM <tabel>;` (kosongkan sisa rusak bila perlu)
2. Import CSV: Supabase Dashboard → Table Editor → pilih tabel →
   tombol **Import data from CSV** — atau gunakan SQL `COPY`/`INSERT`.
3. Buka katalog publik → pastikan data tampil; buka admin → pastikan
   dashboard normal.

**Skenario B — struktur tabel hilang (tabel terhapus):**

1. SQL Editor → jalankan `sql/supabase-schema.sql` (membuat ulang semua
   tabel + RLS), lalu `sql/perbaikan-policy.sql`.
2. Lanjutkan Skenario A.

**Skenario C — proyek Supabase hilang total:**

1. Buat proyek baru → catat URL & kredensial baru.
2. **Dari artifact pg_dump** (paling lengkap): unduh artifact terbaru →
   `gunzip -c cadangan-aplikasikund-*.sql.gz > cadangan.sql` →
   `psql "$SUPABASE_DB_URL" -f cadangan.sql` (struktur + data sekali jalan).
3. Alternatif tanpa psql: jalankan `sql/supabase-schema.sql` →
   `sql/perbaikan-policy.sql`, lalu restore CSV/JSON semua tabel (Skenario A)
   + unggah ulang berkas Storage.
4. Perbarui `js/config.js` (SUPABASE_URL + SUPABASE_ANON_KEY baru) →
   upload ke GitHub.

**Skenario D — website/error kode:** upload kembali ZIP cadangan terakhir
ke repo GitHub (lihat `docs/ALUR-UPDATE.md` Bagian "Sebelum update besar").

## 5. Peran & kontak

- **Pelaksana backup mingguan otomatis**: GitHub Actions (setelah secret
  `SUPABASE_DB_URL` terisi) — pantau sekali seminggu di tab Actions.
- **Pelaksana backup manual alternatif**: pemilik situs (± 5 menit per pekan).
- **Pelaksana pemulihan**: pemilik situs; eskalasi ke developer Aplikasiku.nd
  bila skema database perlu diperbaiki.
- Data kontak darurat: email/WA pada halaman Kontak situs.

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

- **RPO** (batas data yang boleh hilang): maksimal **7 hari** — backup mingguan.
- **RTO** (batas waktu pulih): **1 hari kerja** — restore CSV via Supabase Table Editor/SQL.

## 3. Prosedur backup

### 3.1 Mingguan (disarankan: Jumat sore) + sebelum setiap update kode

Jalankan dari komputer apa pun yang punya `curl` (Windows: Git Bash):

```bash
SUPABASE_URL="https://xxxx.supabase.co" \
SUPABASE_SERVICE_ROLE="<service_role key — dashboard Supabase > Settings > API>" \
bash tools/backup-supabase.sh
```

Hasil: `backups/<tanggal>/app_demos.csv`, `inquiries.csv`, `posts.csv`.

Simpan hasilnya **di luar komputer yang dipakai bekerja** (Google Drive,
flashdisk, dsb.). Prinsip 3-2-1: 3 salinan, 2 media, 1 di tempat lain.

### 3.2 Bulanan — Storage + retensi

1. Supabase Dashboard → **Storage** → unduh folder bucket (atau minimal
   folder yang berubah bulan itu).
2. Jalankan `sql/retensi-data.sql` di SQL Editor (setelah backup selesai)
   untuk membersihkan data kontak yang lewat 24 bulan — kewajiban
   Kebijakan Privasi.

### 3.3 Kuartalan — uji restore

Pilih 1 tabel CSV, pulihkan ke tempat uji, hitung barisnya sama dengan
CSV. Uji dianggap lulus bila jumlah baris cocok dan beberapa baris acak
terbaca benar. Catat tanggal uji di bawah.

**Log uji restore:** (isi setiap kali selesai)

| Tanggal | Tabel diuji | Hasil | Oleh |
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
2. Jalankan `sql/supabase-schema.sql` → `sql/perbaikan-policy.sql`.
3. Restore CSV semua tabel (Skenario A) + unggah ulang berkas Storage.
4. Perbarui `js/config.js` (SUPABASE_URL + SUPABASE_ANON_KEY baru) →
   upload ke GitHub.

**Skenario D — website/error kode:** upload kembali ZIP cadangan terakhir
ke repo GitHub (lihat `docs/ALUR-UPDATE.md` Bagian "Sebelum update besar").

## 5. Peran & kontak

- **Pelaksana backup mingguan**: pemilik situs (± 5 menit per pekan).
- **Pelaksana pemulihan**: pemilik situs; eskalasi ke developer Aplikasiku.nd
  bila skema database perlu diperbaiki.
- Data kontak darurat: email/WA pada halaman Kontak situs.

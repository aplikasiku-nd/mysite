# ALUR UPDATE — APLIKASIKU.ND

Panduan ini menjawab satu pertanyaan: **"bagaimana cara melakukan update di masa depan?"** Ada dua jenis update yang jalurnya berbeda.

---

## 1. Update DATA / KONTEN (paling sering — tanpa upload file)

Untuk: menambah/mengedit aplikasi, kategori, artikel, testimoni, FAQ, headline beranda, logo, warna, nomor WhatsApp, prospek pelanggan.

**Cara:** buka `admin.html` → login → lakukan perubahan → **Simpan**.

**Syarat agar publik ikut melihatnya:** `js/config.js` sudah berisi `SUPABASE_URL` + `SUPABASE_ANON_KEY` (dipasang **sekali** oleh pemilik situs). Setelah itu:

- Semua pengunjung yang membuka link otomatis terhubung ke database yang sama.
- Setiap perubahan panel admin **langsung terlihat oleh publik** begitu halaman dibuka/di-refresh.
- Pengunjung tidak perlu mengatur, tidak perlu login, tidak perlu punya akun Supabase.

> Jika `js/config.js` masih kosong → situs berjalan Mode Demo; perubahan panel hanya ada di browser Anda sendiri dan tidak akan pernah terlihat publik.

---

## 2. Update FILE / KODE (saat ada versi baru dari developer atau Anda mengubah tampilan)

Untuk: perbaikan bug, fitur baru, perubahan desain — semua file di dalam `aplikasiku-nd.zip`.

### Langkah di GitHub (tanpa software apa pun)

1. Buka repo Anda di `github.com` → pastikan login.
2. Klik **Add file → Upload files**.
3. **Drag & drop semua file dan folder** dari versi terbaru (ekstrak zip dulu, lalu seret seluruh isinya — folder boleh diseret sekaligus, GitHub mempertahankan struktur).
4. Tulis pesan commit, misal `Update v1.4` → klik **Commit changes**.
5. Tunggu **±1–2 menit** (GitHub Pages membangun ulang otomatis).
6. Buka link website → perubahan sudah tampil. Bila di browser Anda masih versi lama: **Ctrl+Shift+R** (HP: gunakan tab penyamaran untuk cek versi bersih).

> Menyeret SEMUA file aman dilakukan: file yang tidak berubah nilainya sama persis, jadi tidak ada efek samping.

### Versi & pencatatan perubahan (SemVer + CHANGELOG) — WAJIB sejak v1.4

Setiap perubahan kode **wajib dicatat** di `CHANGELOG.md` dengan penomoran
Semantic Versioning (`MAJOR.MINOR.PATCH`), misal `v1.4.1` untuk perbaikan
kecil, `v1.5.0` untuk fitur baru.

Urutan yang benar saat mengubah kode:

1. Edit file kode.
2. Catat perubahan di `CHANGELOG.md` (di bawah `[Unreleased]` atau versi baru).
3. Naikkan penanda versi:
   - `?v=` di file HTML yang memuat aset yang berubah (mis. `?v=1.6`),
   - angka `CACHE` di `sw.js` (`aplikasiku-nd-v1.6`) — agar cache PWA ikut baru,
   - `"version"` di `package.json`.
4. Push/upload ke GitHub (Bagian 2 di atas). CI otomatis menjalankan cek sintaks + uji browser; bila gagal, perbaiki sebelum dianggap rilis.

- **Bila Anda menerima versi baru dari developer**: poin 2–3 sudah dilakukan developer — Anda cukup upload semua file.
- **Bila Anda mengedit sendiri**: ikuti keempat langkah di atas; bila tidak dinaikkan pun, pengunjung tetap melihat versi baru dalam ±10 menit (masa cache GitHub Pages) — hanya PWA yang sudah terpasang perlu cache baru.

### Khusus v1.6 — bila kode Edge Function berubah

File di `supabase/functions/**` TIDAK ikut ke hosting statis (GitHub/
Cloudflare) — deploy terpisah via Supabase CLI:

```bash
supabase functions deploy inquiry-notify --no-verify-jwt
```

Kunci tetap berlaku untuk file frontend biasa. Bila SQL trigger
(`sql/webhook-inquiry.sql`) diubah, jalankan ulang di SQL Editor
(aman diulang).

### Sebelum update besar — cadangkan dulu

Di repo GitHub: **Code → tombol hijau Code → Download ZIP** — simpan sebagai cadangan versi yang sedang online. Bila hasil update bermasalah, upload kembali isi cadangan itu untuk mengembalikan keadaan.

---

## 3. Update dari developer (Aplikasiku.nd v1.x)

Setiap kali versi baru dirilis, developer akan menyertakan **daftar file yang berubah**. Dua pilihan:

- **Praktis (disarankan)**: upload semua isi zip terbaru mengikuti Langkah di Bagian 2 — satu commit, selesai.
- **Ringan**: upload hanya file yang tercantum berubah (misal hanya `js/core.js` + `js/page-detail.js` + `demo.html`).

Selalu ikuti catatan rilis: beberapa versi meminta menjalankan file SQL tertentu di **Supabase SQL Editor** (aman diulang; setiap langkah melaporkan `OK`/`GAGAL`) — lakukan SEBELUM menguji fitur baru.

---

## 4. Backup otomatis bersamaan dengan update

Karena tiap update menyentuh data yang sudah dikumpulkan (aplikasi, prospek),
jalankan cadangan database **sebelum** mengunggah kode baru:

```bash
SUPABASE_URL="https://xxxx.supabase.co" \
SUPABASE_SERVICE_ROLE="<service_role dari dashboard>" \
bash tools/backup-supabase.sh
```

Hasil CSV tersimpan di folder `backups/<tanggal>/`. Prosedur lengkap
(restore, uji berkala, retensi): `docs/DR-BCP.md`.

---

## 5. Checklist cepat setelah update

| Cek | Cara |
|---|---|
| Versi baru sudah online | Buka link, atau `https://<user>.github.io/<repo>/?cek=versi` + Ctrl+Shift+R |
| Mode berjalan | Pil **"Mode Demo"** hilang di kiri bawah = terhubung Supabase |
| Data tersinkron | Buka katalog di HP dan laptop — isi sama |
| Panel admin | Login di `admin.html`, tambah 1 aplikasi uji, pastikan muncul di katalog |
| Demo aplikasi | Buka satu demo via tombol **Coba Demo** |
| Video demo | Buka aplikasi yang punya video — iframe harus tampil, bukan "menolak untuk terhubung" |
| CI hijau | Tab **Actions** di repo GitHub: semua centang hijau |
| PWA terpasang | Chrome HP: menu → **Tambahkan ke layar utama** berfungsi |

---

## Ringkasan satu kalimat

**Konten = lewat panel admin (tersimpan pusat di Supabase, publik langsung melihat). Kode/tampilan = upload file ke GitHub (online otomatis ±1–2 menit). Keduanya hanya butuh dipasang sekali: kredensial di `js/config.js`.**

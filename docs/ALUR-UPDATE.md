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
4. Tulis pesan commit, misal `Update v1.3` → klik **Commit changes**.
5. Tunggu **±1–2 menit** (GitHub Pages membangun ulang otomatis).
6. Buka link website → perubahan sudah tampil. Bila di browser Anda masih versi lama: **Ctrl+Shift+R** (HP: gunakan tab penyamaran untuk cek versi bersih).

> Menyeret SEMUA file aman dilakukan: file yang tidak berubah nilainya sama persis, jadi tidak ada efek samping.

### Penanda versi aset (`?v=`) — kapan perlu naik

Setiap file HTML memuat tautan aset berbentuk `css/style.css?v=1.3` dan `js/app.js?v=1.3`. Angka ini menendang cache browser pengunjung agar segera mengambil file baru.

- **Bila Anda menerima versi baru dari developer**: angka versi di dalam file HTML sudah dinaikkan oleh developer — Anda cukup upload semua file, tidak perlu mengedit apa pun.
- **Bila Anda mengedit sendiri** `css/style.css` atau `js/*.js` dan ingin langsung terlihat: ubah angka di belakang `?v=` pada file HTML yang memuatnya (mis. `?v=1.4`), lalu upload file HTML tersebut bersama file yang diedit.
- Bila tidak dinaikkan pun, pengunjung tetap melihat versi baru dalam ±10 menit (masa cache GitHub Pages).

### Sebelum update besar — cadangkan dulu

Di repo GitHub: **Code → tombol hijau Code → Download ZIP** — simpan sebagai cadangan versi yang sedang online. Bila hasil update bermasalah, upload kembali isi cadangan itu untuk mengembalikan keadaan.

---

## 3. Update dari developer (Aplikasiku.nd v1.x)

Setiap kali versi baru dirilis, developer akan menyertakan **daftar file yang berubah**. Dua pilihan:

- **Praktis (disarankan)**: upload semua isi zip terbaru mengikuti Langkah di Bagian 2 — satu commit, selesai.
- **Ringan**: upload hanya file yang tercantum berubah (misal hanya `js/app.js` + `demo.html`).

Selalu ikuti catatan rilis: beberapa versi meminta menjalankan file SQL tertentu di **Supabase SQL Editor** (aman diulang; setiap langkah melaporkan `OK`/`GAGAL`) — lakukan SEBELUM menguji fitur baru.

---

## 4. Checklist cepat setelah update

| Cek | Cara |
|---|---|
| Versi baru sudah online | Buka link, atau `https://<user>.github.io/<repo>/?cek=versi` + Ctrl+Shift+R |
| Mode berjalan | Pil **"Mode Demo"** hilang di kiri bawah = terhubung Supabase |
| Data tersinkron | Buka katalog di HP dan laptop — isi sama |
| Panel admin | Login di `admin.html`, tambah 1 aplikasi uji, pastikan muncul di katalog |
| Demo aplikasi | Buka satu demo via tombol **Coba Demo** |
| Video demo | Buka aplikasi yang punya video — iframe harus tampil, bukan "menolak untuk terhubung" |

---

## Ringkasan satu kalimat

**Konten = lewat panel admin (tersimpan pusat di Supabase, publik langsung melihat). Kode/tampilan = upload file ke GitHub (online otomatis ±1–2 menit). Keduanya hanya butuh dipasang sekali: kredensial di `js/config.js`.**

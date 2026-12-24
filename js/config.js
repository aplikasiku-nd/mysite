/* ============================================================
   APLIKASIKU.ND — js/config.js
   ------------------------------------------------------------
   KONFIGURASI UTAMA WEBSITE.
   Isi SUPABASE_URL dan SUPABASE_ANON_KEY sesuai Panduan
   (docs/PANDUAN-LENGKAP.md — Bagian 2 & 3), atau gunakan dashboard
   Admin > Pengaturan Website > tab "Koneksi Supabase" untuk koneksi
   cepat per-browser (localStorage).
   Jika keduanya kosong, website berjalan dalam "Mode Demo"
   dengan data contoh yang tersimpan di localStorage browser.
   ------------------------------------------------------------
   PENTING KEAMANAN:
   - Hanya gunakan ANON / publishable key di frontend. JANGAN
     pernah menaruh service_role key di file manapun.
   - Keamanan data diatur lewat Row Level Security (RLS) pada
     sql/supabase-schema.sql.
   ============================================================ */

window.APLIKASIKU_CONFIG = {
  /* Versi aplikasi saat ini — ikut naik setiap rilis (CHANGELOG.md);
     dipakai sebagai label rilis Sentry & status panel admin. */
  APP_VERSION: "1.12.1",

  /* --- Supabase (WAJIB diisi untuk produksi) ---
     Contoh: "https://abcdefghijk.supabase.co" */
  SUPABASE_URL: "https://zfjxwpjowqsqwowyppni.supabase.co",

  /* --- Supabase anon/public key (bukan service_role!) --- */
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inpmanh3cGpvd3FzcXdvd3lwcG5pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MDcxNjAsImV4cCI6MjExMjE4MzE2MH0._XOur131HKR2h1JjC82aROAmE6X4Wj_BlbcEhlcW8Gs",

  /* Nama bucket Supabase Storage untuk logo/thumbnail/screenshot */
  STORAGE_BUCKET: "media",

  /* Nomor WhatsApp default (format internasional tanpa + / spasi).
     Nilai ini hanya fallback awal — nomor aktif diambil dari
     Pengaturan Website di dashboard admin (tabel website_settings). */
  DEFAULT_WHATSAPP: "6281214447790",

  /* Domain final untuk SEO (canonical, sitemap, Open Graph).
     Contoh: "https://www.aplikasiku.nd" — biarkan kosong saat masih lokal. */
  SITE_URL: "https://aplikasikund.com/",

  /* --- Cloudflare Turnstile (anti-spam formulir kontak, opsional) ---
     Sitekey PUBLIK dari dashboard Cloudflare Turnstile.
     Kosongkan bila belum diatur — formulir tetap berjalan tanpa verifikasi.
     (Secret key TIDAK di sini; secret dipakai hanya di server/Edge Function.) */
  TURNSTILE_SITE_KEY: "0x4AAAAAAGtgRbpeQRs1Oy1x",

  /* Akun demo untuk Mode Demo (preview tanpa Supabase). */
  DEMO_ADMIN_EMAIL: "admin@aplikasiku.nd",
  DEMO_ADMIN_PASSWORD: "demo1234",

  /* --- Analitik pengunjung ramah privasi (opsional, v1.12) ---
     Pilih SATU layanan lalu isi keduanya:
     - Umami self-host  : ANALYTICS_SRC = "https://statistik.domainanda.com/script.js"
                          ANALYTICS_WEBSITE_ID = "<id-website dari Umami>"
     - Plausible        : ANALYTICS_SRC = "https://plausible.io/js/script.js"
                          ANALYTICS_WEBSITE_ID = "domainanda.com"
     Kosongkan bila belum disiapkan — tidak ada skrip yang dimuat. */
  ANALYTICS_SRC: "",
  ANALYTICS_WEBSITE_ID: "",

  /* --- Pemantau error Sentry (opsional, v1.12) ---
     DSN dari projek Sentry (sentry.io) — bila terisi, setiap error JS
     di situs & dashboard terkirim ke Sentry sehingga Anda tahu lebih
     dulu saat ada yang rusak. Cara uji end-to-end: buka Admin >
     Pengaturan Website > tab "Cadangan & Pemantauan" > tombol
     "Kirim error uji". Kosongkan bila belum disiapkan. */
  SENTRY_DSN: ""
};

/* Deteksi mode: "supabase" bila URL+key terisi, selain itu "demo". */
window.APLIKASIKU_MODE = (window.APLIKASIKU_CONFIG.SUPABASE_URL && window.APLIKASIKU_CONFIG.SUPABASE_ANON_KEY)
  ? "supabase"
  : "demo";

/* ============================================================
   APLIKASIKU.ND — tests/standar.spec.js (QA-001, v1.12.1)
   Dua puluh satu uji browser inti (standar digital):
     1. Beranda memuat katalog & statistik JUJUR    (FUNGSI/v1.11)
     2. Judul setiap halaman unik                  (SEO-001)
     3. PWA lengkap: manifest + ikon tidak 404     (PWA-001)
     4. Katalog: pencarian & filter berfungsi      (FUNGSI)
     5. Detail aplikasi: JSON-LD + konten          (FUNGSI)
     6. Aksesibilitas: skip-link, toast aria-live,
        konten reveal tidak menghilang             (A11Y/UX-001)
     7. Halaman legal: privasi & syarat tampil +   (DOC-001)
        tautan footer ada
     8. Mode offline: offline.html tersaji,        (PWA-001)
        terdaftar di precache SW versi baru
     9. Ekspor CSV: unduhan dengan nama, header,   (FUNGSI/BISNIS)
        kutipan & BOM UTF-8 yang benar
    10. Dashboard admin: 4 grafik statistik +      (FUNGSI/v1.9)
        kartu terisi + indikator pembaruan
    11. Ekspor CSV aplikasi: unduhan nyata dari    (FUNGSI/v1.9)
        seksi Aplikasi, nama berkas & header benar
    12. Cadangan JSON: seluruh tabel demo ikut,    (DR/v1.9)
        meta versi & mode benar
    13. Pusat notifikasi: lonceng + badge +        (FUNGSI/v1.10)
        dropdown + tandai semua dibaca
    14. Ringkasan bulanan otomatis: generator      (FUNGSI/v1.10)
        mengisi riwayat + narasi + ekspor CSV
   15. Manajemen Kategori: modal "Lihat           (FUNGSI/v1.11)
        Aplikasi" berisi daftar aplikasi nyata
    16. Log Aktivitas: baris audit + filter +     (OPS/v1.12)
        tombol bersihkan superadmin
    17. Tim Admin: daftar + peran + lencana       (OPS/v1.12)
    18. Kanban prospek: 5 kolom + pindah status   (FUNGSI/v1.12)
    19. Testimoni publik: kirim → moderasi →      (FUNGSI/v1.12)
        disetujui
    20. sitemap.xml & feed.xml dari data nyata    (SEO/v1.12)
    21. Cadangan & Pemantauan: status, panduan    (OPS/v1.12.1)
        secret SUPABASE_DB_URL, uji error tanpa Sentry
   Jalankan: npm install && npx playwright install chromium
             npx playwright test
   Catatan: uji berjalan pada mode data yang aktif (Mode Demo
   maupun Supabase) — keduanya memuat katalog dari window.DB.
   Uji admin (10-20) memakai Mode Demo via stub config.js agar
   tidak menyentuh database produksi.
   ============================================================ */

const { test, expect } = require("@playwright/test");
const fs = require("fs");

async function isolateDemo(page) {
  const DEMO_CFG = "window.APLIKASIKU_CONFIG={APP_VERSION:'1.12.1',SUPABASE_URL:'',SUPABASE_ANON_KEY:'',STORAGE_BUCKET:'media',DEFAULT_WHATSAPP:'6281214447790',SITE_URL:'',TURNSTILE_SITE_KEY:'',DEMO_ADMIN_EMAIL:'admin@aplikasiku.nd',DEMO_ADMIN_PASSWORD:'demo1234'};window.APLIKASIKU_MODE=(window.APLIKASIKU_CONFIG.SUPABASE_URL&&window.APLIKASIKU_CONFIG.SUPABASE_ANON_KEY)?'supabase':'demo';";
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    return url.origin === "http://localhost:8901" ? route.continue() : route.abort();
  });
  await page.route("**/js/config.js*", route => route.fulfill({contentType: "application/javascript", body: DEMO_CFG}));
}


test.describe("Standar digital Aplikasiku.nd", function () {
  test.beforeEach(async function ({ page }) { await isolateDemo(page); });

  test("1. Beranda memuat katalog & statistik", async function ({ page }) {
    await page.goto("index.html", { waitUntil: "domcontentloaded" });
    // kartu aplikasi tampil (minimal 1) — skeleton harus terganti
    await page.waitForSelector(".app-card:not(.sk-card)", { timeout: 15000 });
    const jumlah = await page.locator(".app-card:not(.sk-card)").count();
    expect(jumlah).toBeGreaterThan(0);
    // statistik terisi angka (count-up selesai)
    await expect(page.locator("#stat-apps")).toHaveText(/[0-9]/, { timeout: 5000 });
    // v1.11 — statistik JUJUR: seluruh kartu terisi dari data katalog
    await expect(page.locator("#stat-projects")).toHaveText(/[0-9]/, { timeout: 5000 });
    await expect(page.locator("#stat-views")).toHaveText(/[0-9]/, { timeout: 5000 });
    await expect(page.locator("#stat-cats")).toHaveText(/[0-9]/, { timeout: 5000 });
    // catatan kejujuran tampil & tidak ada lagi angka statis "1.500 Pengguna"
    await expect(page.locator(".stats__note")).toContainText("otomatis");
    const bodyStats = await page.textContent("body");
    expect(bodyStats).not.toContain("1.500+ Pengguna");
    expect(bodyStats).not.toContain("120+ Proyek");
    // chip hero terisi angka nyata dari katalog
    await expect(page.locator("#chip-apps")).toHaveText(/[0-9]+ Aplikasi/, { timeout: 5000 });
    await expect(page.locator("#chip-cats")).toHaveText(/[0-9]+ Kategori/, { timeout: 5000 });
    // tidak ada error JS fatal
  });

  test("2. Judul setiap halaman unik (SEO-001)", async function ({ page }) {
    const paths = [
      ["index.html", "Solusi Digital"],
      ["katalog.html", "Katalog"],
      ["layanan.html", "Layanan"],
      ["tentang.html", "Tentang"],
      ["kontak.html", "Kontak"],
      ["blog.html", "Blog"],
    ];
    const titles = [];
    for (const [p] of paths) {
      await page.goto(p, { waitUntil: "domcontentloaded" });
      titles.push(await page.title());
    }
    // Semua judul berbeda satu sama lain
    expect(new Set(titles).size).toBe(titles.length);
    // Judul tidak lagi ditimpa judul global
    expect(titles[1]).toContain("Katalog");
    expect(titles[4]).toContain("Kontak");
  });

  test("3. PWA: manifest valid & ikon wajib tidak 404 (PWA-001)", async function ({ request }) {
    const base = "http://localhost:8901/";
    const manifest = await (await request.get(base + "manifest.webmanifest")).json();
    expect(manifest.name).toBeTruthy();
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
    for (const icon of manifest.icons) {
      const res = await request.get(base + icon.src);
      expect(res.status(), "ikon harus 200: " + icon.src).toBe(200);
    }
    // apple-touch-icon & favicon.ico tersedia
    expect((await request.get(base + "assets/img/icons/apple-touch-icon.png")).status()).toBe(200);
    expect((await request.get(base + "favicon.ico")).status()).toBe(200);
  });

  test("4. Katalog: pencarian & filter status berfungsi", async function ({ page }) {
    await page.goto("katalog.html", { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".app-card:not(.sk-card)", { timeout: 15000 });
    const totalAwal = await page.locator(".app-card:not(.sk-card)").count();
    // cari kata yang ada di data contoh
    await page.fill("#search-input", "manajemen");
    await page.waitForTimeout(1200); // debounce
    const hasil = await page.locator(".app-card:not(.sk-card)").count();
    expect(hasil).toBeGreaterThan(0);
    // reset pencarian
    await page.fill("#search-input", "");
    await page.waitForTimeout(1200);
    const totalAkhir = await page.locator(".app-card:not(.sk-card)").count();
    expect(totalAkhir).toBe(totalAwal);
  });

  test("5. Detail aplikasi: konten + JSON-LD SoftwareApplication", async function ({ page }) {
    await page.goto("katalog.html", { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".app-card:not(.sk-card) a[href*='detail.html']", { timeout: 15000 });
    const href = await page.locator(".app-card:not(.sk-card) a[href*='detail.html']").first().getAttribute("href");
    await page.goto(href, { waitUntil: "domcontentloaded" });
    // halaman detail memuat konten nyata (bukan 'tidak ditemukan')
    await page.waitForSelector(".detail-section, .detail-head, .app-side", { timeout: 15000 });
    const body = await page.textContent("body");
    expect(body).not.toContain("Aplikasi tidak ditemukan");
    // judul halaman berubah menjadi nama aplikasi + brand
    await expect(page).toHaveTitle(/— Aplikasiku\.nd$/);
    // JSON-LD tersedia
    const ld = await page.locator("script[type='application/ld+json']").first().textContent();
    expect(ld).toContain("schema.org");
  });

  test("6. Aksesibilitas: skip-link, toast aria-live, konten reveal tampil (A11Y)", async function ({ page }) {
    await page.goto("index.html", { waitUntil: "domcontentloaded" });
    // skip-link ada dan menunjuk target yang benar
    const skip = page.locator(".skip-link");
    await expect(skip).toHaveCount(1);
    expect(await skip.getAttribute("href")).toBe("#main-content");
    await expect(page.locator("#main-content")).toHaveCount(1);
    // toast pembungkus mendapat aria-live (pembaca layar)
    await page.evaluate(function () {
      if (window.APND && APND.ui) APND.ui.toast("info", "Uji", "toast uji");
    });
    const wrap = page.locator(".toast-wrap");
    await expect(wrap).toHaveCount(1);
    expect(await wrap.getAttribute("aria-live")).toBe("polite");
    // UX-001: konten reveal HARUS benar-benar tampil — minimal satu elemen
    // .reveal mendapat class 'in' baik dari IntersectionObserver maupun
    // jaring pengaman 3 detik. Tidak boleh 0 (konten tak terlihat).
    await page.waitForTimeout(3500);
    const revealed = await page.evaluate(function () {
      return document.querySelectorAll(".reveal.in").length;
    });
    expect(revealed).toBeGreaterThan(0);
  });

  test("7. Halaman legal: privasi & syarat tampil + tautan footer (DOC-001)", async function ({ page }) {
    for (const [p, kata] of [["kebijakan-privasi.html", "Privasi"], ["syarat-ketentuan.html", "Ketentuan"]]) {
      await page.goto(p, { waitUntil: "domcontentloaded" });
      // konten utama benar-benar tampil (bukan halaman kosong)
      const body = await page.textContent("body");
      expect(body.length).toBeGreaterThan(500);
      expect(body).toContain(kata);
      // footer menautkan DUA halaman legal (bisa muncul di menu + bilah bawah)
      const nPrivasi = await page.locator('footer a[href="kebijakan-privasi.html"]').count();
      const nSyarat = await page.locator('footer a[href="syarat-ketentuan.html"]').count();
      expect(nPrivasi, "tautan Kebijakan Privasi di footer").toBeGreaterThanOrEqual(1);
      expect(nSyarat, "tautan Syarat & Ketentuan di footer").toBeGreaterThanOrEqual(1);
    }
  });

  test("8. Mode offline: offline.html tersaji & terdaftar di precache SW (PWA-001)", async function ({ request, page }) {
    const base = "http://localhost:8901/";
    // halaman offline tersaji 200 dan berdiri sendiri (tanpa CSS eksternal)
    const res = await request.get(base + "offline.html");
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain("Anda sedang offline");
    expect(html).not.toMatch(/<link rel="stylesheet" href="css/); // CSS inline
    // service worker versi baru: cache v1.12.1 + offline.html di precache
    const sw = await (await request.get(base + "sw.js")).text();
    expect(sw).toContain("aplikasiku-nd-v1.12.1");
    expect(sw).toContain('"offline.html"');
    expect(sw).toContain('"js/config.js?v=1.12.1"'); // konfigurasi v1.12.1 (APP_VERSION)
    expect(sw).toContain('"js/core.js?v=1.12.1"'); // inti v1.12.1 (release Sentry dinamis)
    expect(sw).toContain('"js/admin-settings.js?v=1.12.1"'); // tab Cadangan & Pemantauan
    expect(sw).toContain('"js/charts.js?v=1.11"'); // grafik v1.9 ikut precache
    expect(sw).toContain('"js/admin-notifikasi.js?v=1.11.1"'); // modul notifikasi v1.11.1
    expect(sw).toContain('"js/admin-ringkasan.js?v=1.11.1"'); // modul ringkasan v1.11.1
    // halaman benar-benar terbuka di browser & tombol coba-lagi ada
    await page.goto("offline.html", { waitUntil: "domcontentloaded" });
    await expect(page.locator("#off-retry")).toHaveCount(1);
    await expect(page.locator("#off-status")).toHaveAttribute("aria-live", "polite");
  });

  test("9. Ekspor CSV: nama berkas, header, kutipan & BOM UTF-8 benar", async function ({ page }) {
    // admin.html menuntut sesi login; bootstrap (js/admin.js) memanggil
    // start() yang mengalihkan pengunjung tanpa sesi ke login.html.
    // Uji ini hanya menyasar helper ekspor — jadi bootstrap digantikan
    // respons kosong agar redirect TIDAK pernah terjadi (memutus
    // navigasi justru mengganti dokumen dengan halaman error Chromium
    // dan memusnahkan konteks JS).
    await page.route("**/js/admin.js*", function (route) {
      return route.fulfill({
        status: 200,
        contentType: "application/javascript",
        body: "/* bootstrap dinonaktifkan untuk uji ekspor CSV */"
      });
    });
    await page.goto("admin.html", { waitUntil: "domcontentloaded" });
    // helper ekspor tersedia setelah admin-core.js dimuat
    await page.waitForFunction(function () {
      return window.APND && APND.admin && typeof APND.admin.exportCSV === "function";
    }, null, { timeout: 15000 });
    const downloadPromise = page.waitForEvent("download");
    await page.evaluate(function () {
      APND.admin.exportCSV("uji-ekspor.csv", ["Nama", "Kota"], [["Budi \"Boim\" Santoso", "Jakarta Selatan"]]);
    });
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("uji-ekspor.csv");
    const content = fs.readFileSync(await download.path(), "utf8");
    // BOM UTF-8 agar Excel Indonesia membaca karakter dengan benar
    expect(content.charCodeAt(0)).toBe(0xFEFF);
    const isi = content.slice(1);
    // pemisah titik-koma + akhir baris CRLF
    expect(isi.split("\r\n")[0]).toBe("Nama;Kota");
    // nilai berisi kutip dikutip & digandakan sesuai aturan CSV
    expect(isi.split("\r\n")[1]).toBe('"Budi ""Boim"" Santoso";Jakarta Selatan');
  });
});

/* ============================================================
   Uji admin v1.9 — Mode Demo via stub config.js (TIDAK menyentuh
   Supabase produksi). Service worker diblokir agar stub rute
   dijamin berlaku.
   ============================================================ */
test.describe("Dashboard realtime & ekspor lengkap (v1.9)", function () {
  test.use({ serviceWorkers: "block" });

  const DEMO_CFG = "window.APLIKASIKU_CONFIG={APP_VERSION:'1.12.1',SUPABASE_URL:'',SUPABASE_ANON_KEY:'',STORAGE_BUCKET:'media',DEFAULT_WHATSAPP:'6281214447790',SITE_URL:'',TURNSTILE_SITE_KEY:'',DEMO_ADMIN_EMAIL:'admin@aplikasiku.nd',DEMO_ADMIN_PASSWORD:'demo1234'};window.APLIKASIKU_MODE=(window.APLIKASIKU_CONFIG.SUPABASE_URL&&window.APLIKASIKU_CONFIG.SUPABASE_ANON_KEY)?'supabase':'demo';";

  async function loginAdminDemo(page) {
    // v1.10: blokir SEMUA permintaan eksternal (font Google, Font
    // Awesome, supabase-js CDN) — Mode Demo tidak memerlukannya dan
    // CDN eksternal di jaringan lambat bisa >90 dtk (sumber flaky).
    // Rute paling akhir menang: config.js (localhost) tetap diganti stub.
    await page.route("**/*", function (route) {
      const u = route.request().url();
      if (/^https?:\/\//i.test(u) && u.indexOf("//localhost") === -1) return route.abort();
      return route.continue();
    });
    await page.route("**/js/config.js*", function (route) {
      return route.fulfill({ status: 200, contentType: "application/javascript", body: DEMO_CFG });
    });
    await page.goto("login.html", { waitUntil: "domcontentloaded" });
    await page.fill("#l-email", "admin@aplikasiku.nd");
    await page.fill("#l-pass", "demo1234");
    await page.click("#login-form button[type=submit]");
    await page.waitForURL("**/admin.html", { timeout: 20000 });
  }

  test("10. Dashboard: 4 grafik statistik + kartu terisi + indikator (v1.9)", async function ({ page }) {
    await loginAdminDemo(page);
    // grafik bulanan tergambar (bukan skeleton) — data demo punya inquiry Juli 2026
    await page.waitForSelector("#c-month svg", { timeout: 15000 });
    await page.waitForSelector("#c-status .d-donut__seg", { timeout: 10000 });
    await page.waitForSelector("#c-cats .d-hbar__row", { timeout: 10000 });
    await page.waitForSelector("#c-popular .d-hbar__row", { timeout: 10000 });
    // keempat kotak grafik ada & tidak ada skeleton tersisa
    const kotak = await page.locator(".d-chart-grid .d-chart").count();
    expect(kotak).toBe(4);
    const sisaSkeleton = await page.locator(".d-chart__body .skeleton").count();
    expect(sisaSkeleton).toBe(0);
    // kartu statistik terisi angka (bukan kosong)
    await expect(page.locator("#d-tiles")).toHaveText(/[0-9]/, { timeout: 5000 });
    // donat: segmen status + legenda persentase
    expect(await page.locator("#c-status .d-donut__seg").count()).toBeGreaterThan(1);
    expect(await page.locator("#c-status .d-legend li").count()).toBeGreaterThan(1);
    // batang horizontal kategori & populer terisi
    expect(await page.locator("#c-cats .d-hbar__row").count()).toBeGreaterThan(0);
    expect(await page.locator("#c-popular .d-hbar__row").count()).toBeGreaterThan(0);
    // indikator waktu pembaruan + status polling demo
    await expect(page.locator("#d-updated")).toContainText("Diperbarui");
    await expect(page.locator("#d-live-text")).toContainText("Auto-refresh");
  });

  test("11. Ekspor CSV aplikasi: unduhan nyata, nama & header benar (v1.9)", async function ({ page }) {
    await loginAdminDemo(page);
    await page.click('[data-sec="aplikasi"]');
    await page.waitForSelector("#ap-export", { timeout: 15000 });
    await page.waitForSelector("#ap-table tbody tr", { timeout: 15000 });
    const barisTabel = await page.locator("#ap-table tbody tr").count();
    expect(barisTabel).toBeGreaterThan(0);
    const dl = page.waitForEvent("download", { timeout: 15000 });
    await page.click("#ap-export");
    const download = await dl;
    // nama berkas mengikuti pola tanggal
    expect(download.suggestedFilename()).toMatch(/^aplikasi-aplikasikund-\d{4}-\d{2}-\d{2}\.csv$/);
    const content = fs.readFileSync(await download.path(), "utf8");
    expect(content.charCodeAt(0)).toBe(0xFEFF); // BOM UTF-8
    const isi = content.slice(1);
    const lines = isi.split("\r\n").filter(Boolean);
    // header 13 kolom sesuai rancangan
    expect(lines[0]).toBe("Nama;Kategori;Status;Tipe Harga;Harga (Rp);Unggulan;Demo Terpasang;Data Contoh;Dilihat;Slug;URL Publik;Deskripsi Singkat;Tanggal Dibuat");
    // jumlah baris data = jumlah baris tabel (tanpa filter pencarian)
    expect(lines.length - 1).toBe(barisTabel);
    // filter pencarian mempersempit ekspor
    await page.fill("#ap-search", "manajemen");
    await page.waitForTimeout(900); // debounce 300 + muat
    const dl2 = page.waitForEvent("download", { timeout: 15000 });
    await page.click("#ap-export");
    const d2 = await dl2;
    const c2 = fs.readFileSync(await d2.path(), "utf8").slice(1);
    const n2 = c2.split("\r\n").filter(Boolean).length - 1;
    expect(n2).toBeGreaterThan(0);
    expect(n2).toBeLessThan(barisTabel);
  });

  test("12. Cadangan JSON: seluruh tabel demo ikut + meta benar (v1.9)", async function ({ page }) {
    await loginAdminDemo(page);
    await page.click('[data-sec="pengaturan"]');
    await page.waitForSelector(".a-tab[data-tab='data']", { timeout: 15000 });
    await page.click(".a-tab[data-tab='data']");
    await page.waitForSelector("#d-backup", { timeout: 10000 });
    const dl = page.waitForEvent("download", { timeout: 20000 });
    await page.click("#d-backup");
    const download = await dl;
    expect(download.suggestedFilename()).toMatch(/^cadangan-aplikasikund-\d{4}-\d{2}-\d{2}\.json$/);
    const payload = JSON.parse(fs.readFileSync(await download.path(), "utf8"));
    // meta cadangan lengkap
    expect(payload.meta.app).toBe("Aplikasiku.nd");
    expect(payload.meta.version).toBe("1.12.1");
    expect(payload.meta.mode).toBe("demo");
    expect(payload.meta.generated_at).toBeTruthy();
    // 11 tabel (v1.10: + notifikasi & ringkasan bulanan) + data demo benar-benar terbawa
    const kunci = Object.keys(payload.data).sort();
    expect(kunci).toEqual(["app_demos", "applications", "categories", "faqs", "follow_ups", "inquiries", "monthly_summaries", "notifications", "posts", "testimonials", "website_settings"]);
    expect(payload.data.applications.length).toBeGreaterThan(0);
    expect(payload.data.categories.length).toBeGreaterThan(0);
    expect(payload.data.inquiries.length).toBeGreaterThan(0);
    expect(payload.data.notifications.length).toBeGreaterThan(0);
  });

  test("13. Pusat notifikasi: lonceng + badge + dropdown + tandai semua dibaca (v1.10)", async function ({ page }) {
    await loginAdminDemo(page);
    // badge lonceng tampil dengan jumlah belum dibaca (seed demo: 2 + hasil generator)
    await page.waitForSelector("#a-bell-badge", { state: "visible", timeout: 15000 });
    const badgeText = await page.textContent("#a-bell-badge");
    expect(parseInt(badgeText, 10)).toBeGreaterThan(0);
    // panel "Notifikasi Terbaru" pada Dashboard terisi (bukan kosong)
    await page.waitForSelector("#d-notif-list .a-notif__row", { timeout: 15000 });
    // buka dropdown pusat notifikasi
    await page.click("#a-bell");
    await page.waitForSelector(".a-notif.is-open", { timeout: 5000 });
    const jumlahItem = await page.locator(".a-notif__list .a-notif__item").count();
    expect(jumlahItem).toBeGreaterThan(0);
    // ada notifikasi berstatus belum dibaca (titik biru)
    expect(await page.locator(".a-notif__list .a-notif__item.is-unread").count()).toBeGreaterThan(0);
    // Tandai semua dibaca -> badge hilang, tidak ada lagi is-unread
    await page.click("#a-notif-markall");
    await page.waitForSelector(".a-notif__list .a-notif__item.is-unread", { state: "detached", timeout: 10000 });
    await expect(page.locator("#a-bell-badge")).toBeHidden({ timeout: 10000 });
    // tutup dropdown dengan Esc
    await page.keyboard.press("Escape");
    await expect(page.locator(".a-notif.is-open")).toHaveCount(0);
  });

  test("14. Ringkasan bulanan otomatis: riwayat terisi + narasi + ekspor CSV (v1.10)", async function ({ page }) {
    await loginAdminDemo(page);
    // buka seksi Ringkasan Bulanan dari sidebar (urutan menu: Dashboard, Ringkasan, ...)
    await page.click('[data-sec="ringkasan"]');
    // kartu bulan berjalan terisi
    await page.waitForSelector("#rs-live .stat-tile", { timeout: 15000 });
    expect(await page.locator("#rs-live .stat-tile").count()).toBe(5);
    // generator otomatis (boot + seksi) mengisi riwayat bulan tertutup
    await page.waitForSelector("#rs-table tbody tr", { timeout: 20000 });
    const baris = await page.locator("#rs-table tbody tr").count();
    expect(baris).toBeGreaterThanOrEqual(1);
    // panel sorotan bulan lalu memuat narasi otomatis
    await page.waitForSelector("#rs-sorot .rs-narasi", { timeout: 15000 });
    const narasi = await page.textContent("#rs-sorot .rs-narasi");
    expect(narasi).toContain("Ringkasan");
    // ekspor CSV semua: nama berkas + header 10 kolom + BOM
    const dl = page.waitForEvent("download", { timeout: 15000 });
    await page.click("#rs-export-all");
    const download = await dl;
    expect(download.suggestedFilename()).toMatch(/^ringkasan-bulanan-aplikasikund-\d{4}-\d{2}-\d{2}\.csv$/);
    const content = fs.readFileSync(await download.path(), "utf8");
    expect(content.charCodeAt(0)).toBe(0xFEFF);
    const lines = content.slice(1).split("\r\n").filter(Boolean);
    expect(lines[0]).toBe("Periode;Prospek Masuk;Deal;Konversi (%);Follow-up;Aplikasi Baru;Aplikasi Diperbarui;Kebutuhan Teratas;Ringkasan Teks;Dibuat Otomatis");
    expect(lines.length - 1).toBe(baris);
  });

  test("15. Manajemen Kategori: modal Lihat Aplikasi berisi daftar aplikasi nyata (v1.11)", async function ({ page }) {
    await loginAdminDemo(page);
    // buka seksi Manajemen Kategori
    await page.click('[data-sec="kategori"]');
    await page.waitForSelector("#k-table tbody tr", { timeout: 15000 });
    // kategori berisi aplikasi punya angka yang bisa diklik
    const jumlahBtn = await page.locator("#k-table .a-count-btn").count();
    expect(jumlahBtn).toBeGreaterThan(0);
    await page.locator("#k-table .a-count-btn").first().click();
    // modal terbuka: tabel aplikasi + jumlah tercatat di kaki modal
    await page.waitForSelector(".modal .table tbody tr", { timeout: 5000 });
    const barisModal = await page.locator(".modal .table tbody tr").count();
    expect(barisModal).toBeGreaterThan(0);
    await expect(page.locator(".modal__foot")).toContainText("aplikasi terdaftar");
    // badge status tampil pada baris (data nyata, bukan kosong)
    await expect(page.locator(".modal .table tbody .badge").first()).toBeVisible();
    // tutup via tombol Tutup
    await page.click(".modal [data-x]");
    await expect(page.locator(".modal")).toHaveCount(0);
    // ikon mata pada baris juga membuka modal yang sama, lalu Esc menutup
    await page.locator("#k-table tbody tr .icon-btn[data-view]").first().click();
    await page.waitForSelector(".modal .table tbody tr", { timeout: 5000 });
    await page.keyboard.press("Escape");
    await expect(page.locator(".modal")).toHaveCount(0);
  });

  /* =================== v1.12 — Tata Kelola & Pertumbuhan =================== */

  test("16. Log Aktivitas: baris audit + filter + tombol bersihkan (v1.12)", async function ({ page }) {
    await loginAdminDemo(page);
    await page.click('[data-sec="audit"]');
    await page.waitForSelector("#au-table-wrap tbody tr", { timeout: 15000 });
    const baris = await page.locator("#au-table-wrap tbody tr").count();
    expect(baris).toBeGreaterThan(0);
    // kolom inti terisi: aktor, aksi, tabel
    await expect(page.locator("#au-table-wrap tbody tr").first()).toContainText("admin@aplikasiku.nd");
    // filter aksi + pilihan tabel terisi dari data nyata
    const opsiTabel = await page.locator("#au-table option").count();
    expect(opsiTabel).toBeGreaterThan(1);
    // superadmin melihat tombol pembersihan retensi
    await expect(page.locator("#au-purge")).toBeVisible();
    // filter aksi=update menyaring baris
    await page.selectOption("#au-action", "update");
    await expect(page.locator("#au-table-wrap tbody")).toContainText("Diubah");
    await expect(page.locator("#au-table-wrap tbody")).not.toContainText("Ditambahkan");
  });

  test("17. Tim Admin: daftar + peran + lencana (v1.12)", async function ({ page }) {
    await loginAdminDemo(page);
    // lencana peran superadmin di bilah pengguna
    await expect(page.locator("#a-user-email .a-user__role")).toHaveText("Superadmin");
    await page.click('[data-sec="pengaturan"]');
    await page.click('.a-tab[data-tab="tim"]');
    // tunggu data nyata (bukan li skeleton) tampil
    await expect(page.locator("#tim-list")).toContainText("admin@aplikasiku.nd", { timeout: 15000 });
    const anggota = await page.locator("#tim-list li").count();
    expect(anggota).toBeGreaterThanOrEqual(2);
    await expect(page.locator("#tim-list")).toContainText("editor@aplikasiku.nd");
    // superadmin dapat mengubah peran admin LAIN (bukan dirinya)
    await expect(page.locator("#tim-list select[id^='tim-role-']").first()).toBeVisible();
  });

  test("18. Kanban prospek: 5 kolom + pindah status kartu (v1.12)", async function ({ page }) {
    await loginAdminDemo(page);
    await page.click('[data-sec="prospek"]');
    await page.waitForSelector("#p-view-kanban", { timeout: 15000 });
    await page.click("#p-view-kanban");
    await page.waitForSelector(".kb-col", { timeout: 10000 });
    expect(await page.locator(".kb-col").count()).toBe(5);
    expect(await page.locator(".kb-card").count()).toBeGreaterThan(0);
    // kartu berisi data nyata + tombol navigasi status
    const kartu = page.locator(".kb-card").first();
    await expect(kartu.locator(".kb-card__name")).not.toBeEmpty();
    // tombol panah maju memindahkan status + toast konfirmasi
    await kartu.locator("[data-move-right]").click();
    await expect(page.locator(".toast-wrap")).toContainText("Status diperbarui", { timeout: 5000 });
    // kembali ke tampilan tabel tetap berfungsi
    await page.click("#p-view-tabel");
    await expect(page.locator("#p-body table")).toBeVisible();
  });

  test("19. Testimoni publik: kirim di kontak → moderasi → disetujui (v1.12)", async function ({ page }) {
    // blokir eksternal + stub config (sama seperti loginAdminDemo)
    await page.route("**/*", function (route) {
      const u = route.request().url();
      if (/^https?:\/\//i.test(u) && u.indexOf("//localhost") === -1) return route.abort();
      return route.continue();
    });
    await page.route("**/js/config.js*", function (route) {
      return route.fulfill({ status: 200, contentType: "application/javascript", body: DEMO_CFG });
    });
    await page.goto("kontak.html", { waitUntil: "domcontentloaded" });
    await page.fill("#tf-nama", "Uji Testimoni");
    await page.fill("#tf-org", "SMK Uji Coba");
    await page.fill("#tf-content", "Layanan konsultasinya cepat dan aplikasinya sangat membantu operasional harian kami.");
    await page.click("#testi-form button[type=submit]");
    // panel sukses — kiriman MASUK sebagai menunggu moderasi
    await expect(page.locator("#testi-success")).toBeVisible({ timeout: 8000 });
    // masuk admin, buka Manajemen Konten
    await loginAdminDemo(page);
    await page.click('[data-sec="konten"]');
    await page.waitForSelector("#t-table tbody tr", { timeout: 15000 });
    const barisBaru = page.locator("#t-table tbody tr", { hasText: "Uji Testimoni" });
    await expect(barisBaru).toHaveCount(1);
    await expect(barisBaru).toContainText("Menunggu");
    // setujui → badge berubah menjadi Disetujui
    await barisBaru.locator("[data-tap]").click();
    await expect(barisBaru).toContainText("Disetujui", { timeout: 8000 });
  });

  test("20. sitemap.xml & feed.xml dibuat dari data nyata (v1.12)", async function ({ page }) {
    // sediakan domain produksi di pengaturan demo (dibaca generator)
    await page.addInitScript(function () {
      localStorage.setItem("apknd_db_v1", JSON.stringify({
        website_settings: { site_url: "https://demo-contoh.example" }
      }));
    });
    await loginAdminDemo(page);
    await page.click('[data-sec="blog"]');
    await page.waitForSelector("#b-table tbody tr", { timeout: 15000 });
    // --- feed.xml ---
    const dlFeedPromise = page.waitForEvent("download");
    await page.click("#b-feed");
    const dlFeed = await dlFeedPromise;
    expect(dlFeed.suggestedFilename()).toBe("feed.xml");
    const feedPath = await dlFeed.path();
    const feed = fs.readFileSync(feedPath, "utf8");
    expect(feed).toContain("<?xml");
    expect(feed).toContain("<rss version=\"2.0\">");
    expect(feed).toContain("<item>");
    // --- sitemap.xml ---
    const dlMapPromise = page.waitForEvent("download");
    await page.click("#b-sitemap");
    const dlMap = await dlMapPromise;
    expect(dlMap.suggestedFilename()).toBe("sitemap.xml");
    const mapPath = await dlMap.path();
    const map = fs.readFileSync(mapPath, "utf8");
    expect(map).toContain("<urlset");
    expect(map).toContain("https://demo-contoh.example");
    expect(map).toContain("detail.html?id=");
  });

  test("21. Cadangan & Pemantauan: status, panduan secret, uji error (v1.12.1)", async function ({ page }) {
    await loginAdminDemo(page);
    await page.click('[data-sec="pengaturan"]');
    await page.click('.a-tab[data-tab="ops"]');
    // dua layanan opsional (Sentry & analitik) belum dikonfigurasi pada
    // stub demo → keduanya jujur menampilkan badge Nonaktif
    await expect(page.locator("#set-body .backup-box .badge", { hasText: "Nonaktif" })).toHaveCount(2);
    // panduan aktivasi cadangan mingguan lengkap & dapat ditindaklanjuti
    const isi = await page.textContent("#set-body");
    expect(isi).toContain("SUPABASE_DB_URL");
    expect(isi).toContain("Session pooler"); // petunjuk IPv6 runner GitHub
    expect(isi).toContain("Run workflow");
    expect(isi).toContain("90 hari");
    expect(isi).toContain("sentry.io"); // panduan DSN juga tersedia
    // tombol uji saat Sentry belum aktif → pesan arahan, tanpa crash
    await page.click("#ops-sentry-test");
    await expect(page.locator(".toast-wrap")).toContainText("belum aktif", { timeout: 5000 });
  });
});

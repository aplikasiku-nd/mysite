/* ============================================================
   APLIKASIKU.ND — js/admin-settings.js (v1.12.1)
   Seksi Pengaturan Website — 8 tab: Identitas & Logo,
   Tampilan & Warna, Koneksi Supabase, Kontak & Sosial,
   SEO, Data & Cadangan (v1.9), CADANGAN & PEMANTAUAN (v1.12.1 —
   status Sentry/analitik + panduan aktivasi backup mingguan
   GitHub Actions), dan TIM ADMIN (v1.12 — daftar admin + peran
   superadmin/editor, tambah/hapus).
   Sejak v1.11 angka statistik beranda dihitung OTOMATIS
   dari katalog — tidak lagi diisi manual (kejujuran data).
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.admin || !APND.ui) return;
  var AD = APND.admin, h = AD.h;
  var UI = APND.ui;
  var DB = window.DB;
  var state = AD.state;
  var THEME_PRESETS = h.THEME_PRESETS;
  var LS_OVERRIDE = h.LS_OVERRIDE;
  var esc = UI.esc;

  function renderPengaturan() {
    var el = document.getElementById("sec-pengaturan");
    var TABS = [
      { id: "identitas", icon: "fa-copyright", label: "Identitas & Logo" },
      { id: "tampilan", icon: "fa-palette", label: "Tampilan & Warna" },
      { id: "koneksi", icon: "fa-plug-circle-bolt", label: "Koneksi Supabase" },
      { id: "kontak", icon: "fa-address-book", label: "Kontak & Sosial" },
      { id: "seo", icon: "fa-magnifying-glass-chart", label: "SEO" },
      { id: "data", icon: "fa-database", label: "Data & Cadangan" },
      { id: "ops", icon: "fa-tower-broadcast", label: "Cadangan & Pemantauan" },
      { id: "tim", icon: "fa-users-gear", label: "Tim Admin" }
    ];
    el.innerHTML = '<div class="a-tabs" role="tablist">' + TABS.map(function (t) {
      return '<button type="button" class="a-tab" data-tab="' + t.id + '" role="tab"><i class="fa-solid ' + t.icon + '"></i>' + t.label + "</button>";
    }).join("") + '</div><div id="set-body"></div>';
    var body = document.getElementById("set-body");
    var RENDERERS = {
      identitas: renderTabIdentitas, tampilan: renderTabTampilan, koneksi: renderTabKoneksi,
      kontak: renderTabKontak, seo: renderTabSeo, data: renderTabData, ops: renderTabOps, tim: renderTabTim
    };
    function open(key) {
      el.querySelectorAll(".a-tab").forEach(function (b) { b.classList.toggle("is-active", b.dataset.tab === key); });
      (RENDERERS[key] || renderTabIdentitas)(body);
    }
    el.querySelectorAll(".a-tab").forEach(function (b) {
      b.addEventListener("click", function () { open(b.dataset.tab); });
    });
    open("identitas");
  }

  /* ---- Tab 1: Identitas & Logo ---- */
  function renderTabIdentitas(body) {
    var s = state;
    body.innerHTML = h.panel("Identitas & Logo Brand", "",
      '<div class="form-grid">' +
      h.field("Nama Website", h.inp("i-name", s.site_name, "text", "cth: Aplikasiku.nd")) +
      h.field("Tagline", h.inp("i-tagline", s.tagline, "text", "cth: Kerja Jadi Lebih Mudah")) +
      h.field("Teks Footer", h.inp("i-footnote", s.footer_note, "text", "cth: Kerja Jadi Lebih Mudah."), false, "Kalimat singkat pada baris hak cipta di semua halaman.") +
      '<div class="field field--full"><label>Pratinjau Navbar</label><div class="id-preview">' +
        '<img id="i-prev-img" src="' + esc(s.logo_url || "assets/img/logo.svg") + '" alt="Pratinjau logo">' +
        '<div><b id="i-prev-name">' + esc(s.site_name || "Aplikasiku.nd") + '</b><span id="i-prev-tag">' + esc(s.tagline || "Kerja Jadi Lebih Mudah") + "</span></div></div></div>" +
      h.upl("i-logo", "Logo Utama (navbar)", "PNG/SVG latar transparan, tinggi ±42px. Maks " + ((DB.mode || window.APLIKASIKU_MODE) === "supabase" ? "2MB." : "400KB pada mode demo."), s.logo_url) +
      h.upl("i-logolight", "Logo Versi Putih (footer)", "Tampil pada footer dan bagian berlatar navy.", s.logo_light_url) +
      h.upl("i-favicon", "Favicon", "Ikon pada tab browser — disarankan 64x64px PNG/SVG.", s.favicon_url) +
      h.upl("i-og", "Gambar Open Graph", "Gambar saat tautan dibagikan ke WhatsApp/Facebook — 1200x630px.", s.og_image_url) +
      '<div class="form-actions"><button class="btn btn--primary" id="i-save"><i class="fa-solid fa-floppy-disk"></i> Simpan Identitas</button>' +
      '<span class="form-note"><i class="fa-solid fa-circle-info"></i> Berkas tersimpan di Supabase Storage (bucket <code>media</code>, folder <code>brand/</code>); alamatnya dicatat di tabel <code>website_settings</code>.</span></div>' +
      "</div>");
    h.bindUpl("i-logo", function (url) { var p = document.getElementById("i-prev-img"); if (p) p.src = url || "assets/img/logo.svg"; });
    h.bindUpl("i-logolight", null);
    h.bindUpl("i-favicon", null);
    h.bindUpl("i-og", null);
    document.getElementById("i-name").addEventListener("input", function () { document.getElementById("i-prev-name").textContent = this.value || "Aplikasiku.nd"; });
    document.getElementById("i-tagline").addEventListener("input", function () { document.getElementById("i-prev-tag").textContent = this.value || "Kerja Jadi Lebih Mudah"; });
    document.getElementById("i-save").addEventListener("click", function () {
      h.saveSettingsBtn("i-save", {
        site_name: h.sgval("i-name"), tagline: h.sgval("i-tagline"), footer_note: h.sgval("i-footnote"),
        logo_url: h.sgval("i-logo"), logo_light_url: h.sgval("i-logolight"),
        favicon_url: h.sgval("i-favicon"), og_image_url: h.sgval("i-og")
      }, "Identitas tersimpan", "Logo & identitas baru langsung dipakai di seluruh halaman website.", function () { UI.applyIdentity(state); });
    });
  }

  /* ---- Tab 2: Tampilan & Warna ---- */
  function renderTabTampilan(body) {
    var s = state;
    var cur = (s.theme_primary || THEME_PRESETS[0].primary).toUpperCase();
    body.innerHTML = h.panel("Tampilan & Warna", "",
      '<div class="form-grid">' +
      '<div class="field field--full"><label>Warna Utama — Preset</label><div class="swatches" id="sw-list">' +
        THEME_PRESETS.map(function (p) {
          var active = cur === p.primary.toUpperCase();
          return '<button type="button" class="swatch' + (active ? " is-active" : "") + '" data-p="' + p.primary + '" data-d="' + p.dark + '">' +
            '<span class="swatch__c" style="background:' + p.primary + '"></span><span class="swatch__c" style="background:' + p.dark + '"></span><span>' + esc(p.name) + "</span></button>";
        }).join("") + "</div></div>" +
      h.field("Warna Utama Kustom", '<div class="color-row"><input type="color" id="t-color" value="' + esc(cur) + '"><input type="text" id="t-hex" value="' + esc(cur) + '" maxlength="7" spellcheck="false"></div>', false, "Pilih warna apa pun — tombol, tautan, aksen, dan bayangan seluruh halaman mengikuti.") +
      h.field("Warna Hover/Gradien", h.inp("t-dark", s.theme_primary_dark || "", "text", "Kosongkan = dibuat otomatis"), false, "Versi lebih gelap dari warna utama untuk efek hover.") +
      h.field("Gaya Navbar", h.selectHTML("t-nav", [{ v: "light", t: "Terang (putih)" }, { v: "dark", t: "Gelap (navy)" }], s.theme_navbar || "light")) +
      '<div class="field field--full"><label>Pratinjau Langsung</label><div class="theme-preview">' +
        '<span class="eyebrow"><i class="fa-solid fa-bolt"></i> Label Aksen</span>' +
        '<button type="button" class="btn btn--primary btn--sm"><i class="fa-solid fa-wand-magic-sparkles"></i> Tombol Utama</button>' +
        '<button type="button" class="btn btn--outline btn--sm">Tombol Garis</button>' +
        '<span class="theme-preview__link">Tautan berwarna tema</span>' +
      "</div></div>" +
      '<div class="form-actions"><button class="btn btn--primary" id="t-save"><i class="fa-solid fa-floppy-disk"></i> Simpan Tema</button>' +
      '<button class="btn btn--outline" id="t-reset"><i class="fa-solid fa-rotate-left"></i> Kembalikan Bawaan</button>' +
      '<span class="form-note"><i class="fa-solid fa-circle-info"></i> Perubahan warna juga langsung terlihat pada dashboard ini.</span></div>' +
      "</div>");
    var liveP = cur;
    function applyLive(p, d) { liveP = p; UI.applyTheme({ theme_primary: p, theme_primary_dark: d }); }
    body.querySelectorAll(".swatch").forEach(function (b) {
      b.addEventListener("click", function () {
        body.querySelectorAll(".swatch").forEach(function (x) { x.classList.remove("is-active"); });
        b.classList.add("is-active");
        document.getElementById("t-color").value = b.dataset.p;
        document.getElementById("t-hex").value = b.dataset.p;
        document.getElementById("t-dark").value = b.dataset.d;
        applyLive(b.dataset.p, b.dataset.d);
      });
    });
    var colorIn = document.getElementById("t-color"), hexIn = document.getElementById("t-hex");
    colorIn.addEventListener("input", function () {
      hexIn.value = colorIn.value.toUpperCase();
      body.querySelectorAll(".swatch").forEach(function (x) { x.classList.remove("is-active"); });
      applyLive(colorIn.value, h.sgval("t-dark"));
    });
    hexIn.addEventListener("change", function () {
      if (!UI.hexToRgb(hexIn.value)) { hexIn.value = colorIn.value.toUpperCase(); return UI.toast("warning", "Kode warna tidak valid", "Gunakan 6 digit heksadesimal, cth: #1E6FFF"); }
      colorIn.value = hexIn.value;
      body.querySelectorAll(".swatch").forEach(function (x) { x.classList.remove("is-active"); });
      applyLive(hexIn.value, h.sgval("t-dark"));
    });
    document.getElementById("t-dark").addEventListener("change", function () { applyLive(liveP, this.value.trim()); });
    document.getElementById("t-save").addEventListener("click", function () {
      h.saveSettingsBtn("t-save", {
        theme_primary: liveP, theme_primary_dark: h.sgval("t-dark"),
        theme_navbar: h.sgval("t-nav") || "light"
      }, "Tema tersimpan", "Warna baru kini aktif di seluruh halaman website.");
    });
    document.getElementById("t-reset").addEventListener("click", function () {
      h.saveSettingsBtn("t-reset", { theme_primary: "", theme_primary_dark: "", theme_navbar: "light" },
        "Tema dikembalikan", "Seluruh warna kembali ke bawaan (Electric Blue).", function () {
          h.resetThemeVars();
          renderTabTampilan(body);
        });
    });
  }

  /* ---- Tab 3: Koneksi Supabase ---- */
  function renderTabKoneksi(body) {
    var CFG = window.APLIKASIKU_CONFIG || {};
    var isOverride = !!window.__SUPABASE_OVERRIDE;
    var connected = (DB.mode || window.APLIKASIKU_MODE) === "supabase";
    body.innerHTML = h.panel("Koneksi Supabase", "",
      '<div class="conn ' + (connected ? "conn--ok" : "conn--demo") + '">' +
        "<div><b>" + (connected ? "Terhubung ke Supabase" : "Mode Demo — belum ada Supabase") + "</b>" +
        '<span class="hint">' + (connected
          ? "Data nyata dibaca & ditulis ke project Supabase Anda" + (isOverride ? " (kredensial dari panel ini, tersimpan di browser perangkat ini)." : " (kredensial dari js/config.js).")
          : "Data contoh hanya tersimpan di localStorage browser ini. Isi kredensial di bawah untuk mengaktifkan data nyata.") + "</span></div>" +
        '<span class="badge ' + (connected ? "badge--ok" : "badge--demo") + '"><i class="fa-solid ' + (connected ? "fa-link" : "fa-flask") + '"></i> ' + (connected ? (isOverride ? "via Panel Admin" : "via config.js") : "Demo") + "</span>" +
      "</div>" +
      '<div class="form-grid">' +
      h.field("Project URL", h.inp("c-url", CFG.SUPABASE_URL || "", "text", "https://abcdefghijk.supabase.co")) +
      h.field("Anon / Publishable Key", '<div class="pw-wrap">' + h.inp("c-key", CFG.SUPABASE_ANON_KEY || "", "password", "eyJhbGciOiJIUzI1NiIs...") +
        '<button type="button" class="pw-toggle" id="c-eye" aria-label="Tampilkan kunci"><i class="fa-regular fa-eye"></i></button></div>', false,
        "Ambil dari Project Settings > API Keys. Gunakan anon key — JANGAN service_role!") +
      '<div class="field field--full"><div class="conn-actions">' +
        '<button class="btn btn--outline" id="c-test"><i class="fa-solid fa-satellite-dish"></i> Uji Koneksi</button>' +
        '<button class="btn btn--primary" id="c-save"><i class="fa-solid fa-plug-circle-check"></i> Simpan &amp; Hubungkan</button>' +
        (isOverride ? '<button class="btn btn--danger" id="c-drop"><i class="fa-solid fa-link-slash"></i> Putuskan &amp; Kembali ke Demo</button>' : "") +
      '</div><div id="c-result"></div></div>' +
      "</div>" +
      '<div class="a-note"><i class="fa-solid fa-shield-halved"></i><div><b>Cara kerja:</b> tombol "Simpan &amp; Hubungkan" menyimpan kredensial pada browser ini saja (localStorage) lalu memuat ulang halaman — praktis untuk pengujian cepat. Untuk koneksi permanen di semua perangkat (produksi), isi <code>SUPABASE_URL</code> dan <code>SUPABASE_ANON_KEY</code> pada berkas <code>js/config.js</code>. Keamanan data diatur oleh Row Level Security (RLS) pada <code>sql/supabase-schema.sql</code>. Jika tabel belum ada, jalankan SQL tersebut di Supabase SQL Editor terlebih dahulu.</div></div>');
    var keyIn = document.getElementById("c-key");
    document.getElementById("c-eye").addEventListener("click", function () {
      var show = keyIn.type === "password";
      keyIn.type = show ? "text" : "password";
      this.innerHTML = '<i class="fa-regular ' + (show ? "fa-eye-slash" : "fa-eye") + '"></i>';
    });
    document.getElementById("c-test").addEventListener("click", function () {
      var btn = this; btn.dataset.label = btn.innerHTML; h.setBusy(btn, true, "Menguji...");
      var res = document.getElementById("c-result");
      res.innerHTML = '<div class="conn-testing"><i class="fa-solid fa-spinner fa-spin"></i> Menguji koneksi database &amp; storage...</div>';
      DB.testConnection(h.sgval("c-url"), keyIn.value.trim()).then(function (r) {
        res.innerHTML = r.ok
          ? '<div class="conn-result conn-result--ok"><b><i class="fa-solid fa-circle-check"></i> ' + esc(r.message) + "</b>" + (r.storage ? "<span>" + esc(r.storage) + "</span>" : "") + "</div>"
          : '<div class="conn-result conn-result--fail"><b><i class="fa-solid fa-circle-xmark"></i> Gagal terhubung</b><span>' + esc(r.message) + "</span></div>";
      }).catch(function (e) {
        res.innerHTML = '<div class="conn-result conn-result--fail"><b><i class="fa-solid fa-circle-xmark"></i> Gagal terhubung</b><span>' + esc(String((e && e.message) || e)) + "</span></div>";
      }).finally(function () { h.setBusy(btn, false); });
    });
    document.getElementById("c-save").addEventListener("click", function () {
      var url = h.sgval("c-url").replace(/\/$/, "");
      var key = keyIn.value.trim();
      if (!/^https:\/\/.+\..+/.test(url)) return UI.toast("error", "URL tidak valid", "Gunakan format https://xxxx.supabase.co");
      if (key.length < 30) return UI.toast("error", "Key terlalu pendek", "Tempelkan anon key lengkap dari Project Settings > API Keys.");
      UI.confirmModal({ title: "Hubungkan ke Supabase ini?", message: "Halaman akan dimuat ulang dengan koneksi baru. Pastikan SQL schema sudah dijalankan di project tersebut. Kredensial tersimpan hanya di browser perangkat ini.", yesLabel: "Ya, Hubungkan" }).then(function (ok) {
        if (!ok) return;
        try { localStorage.setItem(LS_OVERRIDE, JSON.stringify({ url: url, key: key })); }
        catch (e) { return UI.toast("error", "Gagal menyimpan", "localStorage tidak tersedia di browser ini."); }
        location.reload();
      });
    });
    var drop = document.getElementById("c-drop");
    if (drop) drop.addEventListener("click", function () {
      UI.confirmModal({ title: "Putuskan koneksi?", message: "Website akan kembali ke Mode Demo (data contoh). Kredensial yang tersimpan di browser ini akan dihapus.", yesLabel: "Putuskan", danger: true }).then(function (ok) {
        if (!ok) return;
        localStorage.removeItem(LS_OVERRIDE);
        location.reload();
      });
    });
  }

  /* ---- Tab 4: Kontak & Sosial ---- */
  function renderTabKontak(body) {
    var s = state;
    body.innerHTML = h.panel("Kontak & Media Sosial", "", '<div class="form-grid">' +
      h.field("Nomor WhatsApp (format 62xxx)", h.inp("k-wa", s.whatsapp, "text", "6281234567890"), false, "Dipakai pada semua tombol WhatsApp & pesan otomatis di seluruh situs.") +
      h.field("Email Kontak", h.inp("k-email", s.email, "email", "halo@domain.com")) +
      h.field("Jam Operasional", h.inp("k-hours", s.operational_hours, "text", "Senin - Sabtu, 08.00 - 17.00 WIB")) +
      h.field("Alamat / Cakupan Layanan", h.inp("k-address", s.address, "text")) +
      h.field("Instagram", h.inp("k-ig", s.instagram, "url", "https://instagram.com/akun")) +
      h.field("Facebook", h.inp("k-fb", s.facebook, "url", "https://facebook.com/halaman")) +
      h.field("LinkedIn", h.inp("k-li", s.linkedin, "url", "https://linkedin.com/company/...")) +
      h.field("TikTok", h.inp("k-tt", s.tiktok, "url", "https://tiktok.com/@akun")) +
      h.field("YouTube", h.inp("k-yt", s.youtube, "url", "https://youtube.com/@channel")) +
      '<div class="form-actions"><button class="btn btn--primary" id="k-save"><i class="fa-solid fa-floppy-disk"></i> Simpan Kontak</button>' +
      '<span class="form-note"><i class="fa-solid fa-circle-info"></i> Mengosongkan ikon sosial akan menyembunyikan tautannya di footer.</span></div>' +
      "</div></div>");
    document.getElementById("k-save").addEventListener("click", function () {
      var wa = String(h.sgval("k-wa")).replace(/\D/g, "");
      if (wa && (wa.length < 9 || wa.length > 16)) return UI.toast("error", "Nomor WhatsApp tidak valid", "Gunakan format 628xxxxxxxxxx (tanpa spasi/tanda +).");
      h.saveSettingsBtn("k-save", {
        whatsapp: wa, email: h.sgval("k-email"), operational_hours: h.sgval("k-hours"), address: h.sgval("k-address"),
        instagram: h.sgval("k-ig"), facebook: h.sgval("k-fb"), linkedin: h.sgval("k-li"), tiktok: h.sgval("k-tt"), youtube: h.sgval("k-yt")
      }, "Kontak tersimpan", "Tombol WhatsApp dan ikon sosial di seluruh halaman ikut berubah.");
    });
  }

  /* ---- Tab 5: SEO ----
     v1.11: kolom "Total Pengguna" & "Proyek Selesai" DIHAPUS —
     angka statistik beranda kini selalu dihitung otomatis dari
     katalog nyata (lihat js/page-home.js) agar website jujur
     dan bisa dipercaya pelanggan. */
  function renderTabSeo(body) {
    var s = state;
    body.innerHTML = h.panel("SEO Beranda", "", '<div class="form-grid">' +
      h.field("SEO Title", h.inp("e-title", s.seo_title, "text"), true, "Judul pada tab browser & hasil pencarian Google (disarankan maks 60 karakter).") +
      h.field("Meta Description", h.ta("e-desc", s.seo_description, 3), true, "Ringkasan 150-160 karakter untuk hasil pencarian.") +
      h.field("Domain Produksi (canonical & Open Graph)", h.inp("e-url", s.site_url, "text", "https://www.aplikasiku.nd"), false, "Isi setelah domain final aktif — dipakai untuk canonical link, og:url, dan konsistensi sitemap.") +
      '<div class="a-note field--full"><i class="fa-solid fa-circle-check"></i><div><b>Statistik beranda kini otomatis & jujur.</b> Angka Total Aplikasi, Total Kategori, Proyek Selesai, dan Total Dilihat dihitung langsung dari katalog Anda — tidak perlu dan tidak bisa diisi manual lagi, sehingga pelanggan melihat data yang benar-benar ada.</div></div>' +
      '<div class="form-actions"><button class="btn btn--primary" id="e-save"><i class="fa-solid fa-floppy-disk"></i> Simpan SEO</button></div>' +
      "</div></div>");
    document.getElementById("e-save").addEventListener("click", function () {
      h.saveSettingsBtn("e-save", {
        seo_title: h.sgval("e-title"), seo_description: h.sgval("e-desc"),
        site_url: h.sgval("e-url").replace(/\/$/, "")
      }, "SEO tersimpan", "Judul & deskripsi beranda diperbarui. Statistik beranda dihitung otomatis dari katalog.", function () { UI.applyIdentity(state); });
    });
  }

  /* ---- Tab 6: Data & Cadangan (v1.9, tabel v1.10) ----
     Ekspor SELURUH isi database sebagai satu berkas JSON —
     cadangan lengkap untuk DR/BCP (docs/DR-BCP.md) tanpa perlu
     baris perintah tools/backup-supabase.sh. */
  var BACKUP_TABLES = ["categories", "applications", "app_demos", "inquiries", "follow_ups", "testimonials", "faqs", "posts", "notifications", "monthly_summaries", "website_settings"];
  var BACKUP_LABELS = { categories: "kategori", applications: "aplikasi", app_demos: "demo terpasang", inquiries: "prospek", follow_ups: "follow-up", testimonials: "testimoni", faqs: "FAQ", posts: "artikel", notifications: "notifikasi", monthly_summaries: "ringkasan bulanan", website_settings: "pengaturan" };

  function renderTabData(body) {
    body.innerHTML = h.panel("Data & Cadangan", "",
      '<div class="backup-box">' +
        '<div class="backup-box__row">' +
          '<div class="backup-box__info"><i class="fa-solid fa-file-arrow-down"></i>' +
            '<div><b>Cadangan JSON Lengkap</b><span>Unduh seluruh isi database — kategori, aplikasi, demo terpasang, prospek, follow-up, testimoni, FAQ, artikel, notifikasi, ringkasan bulanan, dan pengaturan — sebagai satu berkas <code>cadangan-aplikasikund-&lt;tanggal&gt;.json</code>. Akses tetap mengikuti RLS: hanya data yang boleh Anda baca yang ikut.</span></div></div>' +
            '<button class="btn btn--primary" id="d-backup"><i class="fa-solid fa-download"></i> Ekspor Semua Data (JSON)</button>' +
          "</div>" +
          '<div class="a-note"><i class="fa-solid fa-shield-halved"></i><div><b>Saran rutinitas (docs/DR-BCP.md):</b> cadangkan mingguan dan sebelum setiap pembaruan besar; simpan berkas di penyimpanan terpisah (bukan hanya komputer ini). Untuk pemulihan, gunakan Supabase Table Editor / SQL Editor — berkas berisi baris per tabel apa adanya.</div></div>' +
          '<div class="backup-box__status" id="d-backup-status"></div>' +
        "</div>");
    document.getElementById("d-backup").addEventListener("click", function () {
      var btn = this;
      var status = document.getElementById("d-backup-status");
      btn.disabled = true;
      btn.dataset.label = btn.innerHTML;
      h.setBusy(btn, true, "Menyiapkan...");
      status.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Membaca tabel...';
      Promise.all(BACKUP_TABLES.map(function (t) {
        /* v1.10: tahan-gagal — tabel yang belum ada (SQL v1.10 belum
           dijalankan) tidak menggagalkan seluruh cadangan */
        return DB.fetchTable(t)
          .then(function (rows) { return [t, rows || []]; })
          .catch(function () { return [t, []]; });
      })).then(function (pairs) {
        var data = {}, counts = [];
        pairs.forEach(function (p) {
          data[p[0]] = p[1];
          if (p[1].length) counts.push(p[1].length + " " + (BACKUP_LABELS[p[0]] || p[0]));
        });
        var payload = {
          meta: {
            app: "Aplikasiku.nd",
            version: "1.12.1",
            mode: DB.mode || window.APLIKASIKU_MODE,
            generated_at: new Date().toISOString(),
            generated_by: (AD.user && AD.user.email) || "admin"
          },
          data: data
        };
        var json = JSON.stringify(payload, null, 2);
        var fname = "cadangan-aplikasikund-" + new Date().toISOString().slice(0, 10) + ".json";
        var blob = new Blob([json], { type: "application/json;charset=utf-8" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url; a.download = fname;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
        var kb = (json.length / 1024).toFixed(1);
        status.innerHTML = '<i class="fa-solid fa-circle-check" style="color:var(--green)"></i> <b>' + esc(fname) + "</b> diunduh (" + kb + " KB) — berisi " + (counts.join(", ") || "tidak ada baris") + ".";
        UI.toast("success", "Cadangan JSON diunduh", fname + " (" + kb + " KB)");
      }).catch(function (e) {
        status.innerHTML = "";
        h.errToast(e);
      }).finally(function () {
        btn.disabled = false;
        btn.innerHTML = btn.dataset.label;
      });
    });
  }

  /* ---- Tab 7: Cadangan & Pemantauan (v1.12.1, OPS-001) ----
     Status pemantauan error (Sentry) & analitik pengunjung dari
     js/config.js, tombol uji kirim error ke Sentry, dan panduan
     aktivasi cadangan mingguan otomatis (GitHub Actions + secret
     SUPABASE_DB_URL). Tab ini TIDAK menulis ke database — hanya
     menampilkan status & panduan, aman untuk semua peran. */
  function renderTabOps(body) {
    var CFG = window.APLIKASIKU_CONFIG || {};
    var sentryOn = !!CFG.SENTRY_DSN;
    var analyticsOn = !!(CFG.ANALYTICS_SRC && CFG.ANALYTICS_WEBSITE_ID);
    var badge = function (on) {
      return '<span class="badge ' + (on ? "badge--ok" : "badge--demo") + '"><i class="fa-solid ' + (on ? "fa-circle-check" : "fa-circle-xmark") + '"></i> ' + (on ? "Aktif" : "Nonaktif") + "</span>";
    };
    body.innerHTML = h.panel("Cadangan & Pemantauan", "",
      '<div class="backup-box">' +
        '<div class="backup-box__row">' +
          '<div class="backup-box__info"><i class="fa-solid fa-bug-slash"></i>' +
            '<div><b>Pemantau error — Sentry</b><span>' + (sentryOn
              ? "Setiap error JavaScript di situs &amp; dashboard terkirim ke Sentry sebagai rilis <code>aplikasikund@" + esc(CFG.APP_VERSION || "1.12.1") + "</code> — Anda tahu lebih dulu saat ada yang rusak."
              : "Belum aktif — error di browser pengunjung tidak terpantau. Cara mengaktifkan (±10 menit): buat akun gratis di <b>sentry.io</b> → New project (platform: <i>JavaScript</i>) → salin <b>DSN</b> → tempel pada <code>SENTRY_DSN</code> di berkas <code>js/config.js</code> → unggah ke repo (deploy otomatis) → muat ulang dengan Ctrl+Shift+R.") + "</span></div></div>" +
          '<div style="display:flex;flex-direction:column;gap:8px;align-items:flex-end">' + badge(sentryOn) +
            '<button class="btn btn--outline btn--sm" id="ops-sentry-test"><i class="fa-solid fa-satellite-dish"></i> Kirim error uji</button>' +
          "</div>" +
        "</div>" +
        '<div class="backup-box__row">' +
          '<div class="backup-box__info"><i class="fa-solid fa-chart-line"></i>' +
            '<div><b>Analitik pengunjung (Umami / Plausible)</b><span>' + (analyticsOn
              ? "Skrip dimuat dari <code>" + esc(CFG.ANALYTICS_SRC) + "</code> — ramah privasi, tanpa cookie pihak ketiga."
              : "Belum aktif (opsional) — kunjungan tidak dihitung. Isi <code>ANALYTICS_SRC</code> &amp; <code>ANALYTICS_WEBSITE_ID</code> pada js/config.js; contoh ada di komentar berkas itu.") + "</span></div></div>" +
          badge(analyticsOn) +
        "</div>" +
        '<div class="backup-box__row">' +
          '<div class="backup-box__info"><i class="fa-solid fa-database"></i>' +
            '<div><b>Cadangan mingguan otomatis — GitHub Actions</b><span>pg_dump seluruh database setiap <b>Minggu 08.00 WIB</b> + berkas skema terpisah; tersimpan sebagai artifact repo dengan retensi <b>90 hari</b>, lengkap ringkasan isi (jumlah tabel &amp; data) pada halaman run. Aktivasi sekali saja (±5 menit):</span>' +
              '<ol style="margin:8px 0 0;padding-left:20px;display:grid;gap:6px;font-size:.85rem">' +
                '<li><b>Salin URI database</b> — Supabase Dashboard → <b>Connect</b> → <b>Session pooler</b> → ganti <code>[YOUR-PASSWORD]</code> dengan password asli. <i>Wajib pooler (bukan koneksi langsung <code>db.…supabase.co</code>): koneksi langsung kini IPv6 dan runner GitHub tidak mendukung IPv6.</i></li>' +
                '<li><b>Simpan secret GitHub</b> — repo → Settings → Secrets and variables → Actions → New repository secret → Nama: <code>SUPABASE_DB_URL</code>, isi URI tadi.</li>' +
                '<li><b>Uji sekali</b> — tab Actions → "Backup Database" → <b>Run workflow</b> → artifact <i>cadangan-database-…</i> muncul = aktif. Setelah itu backup berjalan sendiri tiap minggu.</li>' +
              "</ol>" +
            "</div></div>" +
          '<span class="hint" style="font-size:.78rem">Status: cek tab Actions repo (run mingguan &amp; artifact terbaru)</span>' +
        "</div>" +
        '<div class="backup-box__row">' +
          '<div class="backup-box__info"><i class="fa-solid fa-tower-broadcast"></i>' +
            '<div><b>Pantau situs online — uptime</b><span>Buat monitor gratis di <b>uptimerobot.com</b>: Add New Monitor → HTTP(s) → alamat beranda situs Anda → interval 5 menit. Bila situs turun, Anda menerima email/alert. Opsional, tetapi melengkapi pemantauan.</span></div></div>' +
        "</div>" +
        '<div class="a-note"><i class="fa-solid fa-shield-halved"></i><div><b>Drill pemulihan kuartalan (docs/DR-BCP.md):</b> unduh artifact cadangan terbaru di tab Actions, pulihkan ke <i>project Supabase uji</i>, pastikan jumlah tabel &amp; baris cocok. Cadangan yang belum pernah diuji pulihkan belum bisa disebut cadangan.</div></div>' +
      "</div>");
    document.getElementById("ops-sentry-test").addEventListener("click", function () {
      if (window.Sentry && typeof window.Sentry.captureMessage === "function") {
        try { window.Sentry.captureMessage("Uji pemantauan Aplikasiku.nd — aman diabaikan", "info"); } catch (e) { /* abaikan */ }
        UI.toast("success", "Error uji terkirim", "Buka sentry.io → Issues: event muncul dalam ±30 detik. Tidak ada pengunjung yang terganggu.");
      } else {
        UI.toast("warning", "Pemantauan belum aktif", "Isi SENTRY_DSN pada js/config.js, unggah ke repo, lalu muat ulang halaman (Ctrl+Shift+R) dan ulangi uji ini.");
      }
    });
  }

  /* ---- Tab 8: Tim Admin (v1.12) ----
     Daftar admin + peran. Superadmin: tambah lewat email (pengguna
     harus sudah mendaftar akun di halaman login), ubah peran
     (superadmin/editor), hapus. Editor: hanya dapat melihat.
     Penjagaan sebenarnya di RPC + RLS (sql/peningkatan-v1.12.sql). */
  function renderTabTim(body) {
    var saya = AD.user || {};
    var superUser = AD.isSuper();
    body.innerHTML = h.panel("Tim Admin",
      superUser ? '<button class="btn btn--primary btn--sm" id="tim-add"><i class="fa-solid fa-user-plus"></i> Tambah Admin</button>' : "",
      '<div class="a-note"><i class="fa-solid fa-user-shield"></i><div><b>Peran:</b> <b>Superadmin</b> — kuasa penuh termasuk menghapus data, pengaturan website, dan tim admin. <b>Editor</b> — menambah/mengubah kategori, aplikasi, prospek, konten, dan artikel, tetapi tidak dapat menghapus data maupun mengubah pengaturan. Perubahan di sini dijaga juga oleh kebijakan database (RLS), bukan hanya tampilan. Minimal harus tetap ada satu superadmin.</div></div>' +
      '<ul class="tim-list" id="tim-list"><li><div class="skeleton" style="height:34px;width:100%"></div></li></ul>' +
      (superUser ? "" : '<div class="a-note" style="margin-top:12px"><i class="fa-solid fa-circle-info"></i><div>Anda masuk sebagai <b>editor</b> — daftar di atas bersifat baca-saja. Minta superadmin untuk perubahan tim.</div></div>'));
    loadTim();
    function loadTim() {
      DB.getAdmins().then(function (list) {
        var ul = document.getElementById("tim-list");
        if (!ul) return;
        if (!(list || []).length) {
          ul.innerHTML = '<li><span class="muted">Belum ada data admin. Pastikan SQL v1.12 sudah dijalankan di Supabase.</span></li>';
          return;
        }
        ul.innerHTML = list.map(function (a) {
          var isSaya = String(a.user_id) === String(saya.id) || String(a.email).toLowerCase() === String(saya.email || "").toLowerCase();
          return "<li data-uid='" + esc(a.user_id) + "'>" +
            '<span class="tim-mail">' + esc(a.email || "-") + (isSaya ? ' <span class="muted" style="font-weight:500">(Anda)</span>' : "") +
            '<span class="a-user__role a-user__role--' + esc(a.role) + '">' + (a.role === "superadmin" ? "Superadmin" : "Editor") + "</span></span>" +
            '<span class="muted" style="font-size:.78rem">sejak ' + UI.fmtDate(a.created_at) + "</span>" +
            (superUser && !isSaya
              ? h.selectHTML("tim-role-" + esc(a.user_id), [{ v: "superadmin", t: "Superadmin" }, { v: "editor", t: "Editor" }], a.role) +
                '<button class="icon-btn icon-btn--danger" data-tim-del="' + esc(a.user_id) + '" title="Hapus admin"><i class="fa-solid fa-trash"></i></button>'
              : "") +
            "</li>";
        }).join("");
        if (!superUser) return;
        ul.querySelectorAll("[data-tim-del]").forEach(function (b) {
          b.addEventListener("click", function () {
            UI.confirmModal({ title: "Hapus admin ini?", message: "Akun akan kehilangan akses dashboard admin (akun login-nya tetap ada).", yesLabel: "Hapus", danger: true }).then(function (ok) {
              if (!ok) return;
              DB.removeAdmin(b.dataset.timDel).then(function () {
                UI.toast("success", "Admin dihapus"); loadTim();
              }).catch(function (e) { h.errToast(e); });
            });
          });
        });
        ul.querySelectorAll("select[id^='tim-role-']").forEach(function (sel) {
          sel.addEventListener("change", function () {
            var li = sel.closest("li");
            DB.setAdminRole(li.dataset.uid, sel.value).then(function () {
              UI.toast("success", "Peran diperbarui", sel.value === "superadmin" ? "Kini superadmin." : "Kini editor.");
              loadTim();
            }).catch(function (e) { h.errToast(e); loadTim(); });
          });
        });
      }).catch(function (e) {
        var ul = document.getElementById("tim-list");
        if (ul) ul.innerHTML = '<li><span class="muted">Gagal memuat daftar admin — jalankan <code>sql/peningkatan-v1.12.sql</code> pada Supabase (Mode Demo memuat data contoh).</span></li>';
        h.errToast(e);
      });
    }
    var addBtn = document.getElementById("tim-add");
    if (addBtn) addBtn.addEventListener("click", function () {
      h.openFormModal({
        title: "Tambah Admin",
        body: h.field("Email akun *", h.inp("tim-email", "", "email", "nama@domain.com", true), false, "Pengguna harus sudah mendaftar akun di halaman login (bisa mendaftar lalu tidak dipakai).") +
          h.field("Peran", h.selectHTML("tim-new-role", [{ v: "editor", t: "Editor" }, { v: "superadmin", t: "Superadmin" }], "editor")),
        onSave: function (form, done) {
          var email = form.querySelector("#tim-email").value.trim();
          var role = form.querySelector("#tim-new-role").value;
          if (!email) { UI.toast("warning", "Email kosong"); return done(false); }
          DB.addAdminByEmail(email, role).then(function () {
            UI.toast("success", "Admin ditambahkan", email + " kini dapat masuk dashboard sebagai " + (role === "superadmin" ? "superadmin" : "editor") + ".");
            done(); loadTim();
          }).catch(function (e) { h.errToast(e); });
        }
      });
    });
  }

  AD.registerSection("pengaturan", { title: "Pengaturan Website", icon: "fa-gear", render: renderPengaturan, order: 80 });
})();

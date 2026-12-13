/* ============================================================
   APLIKASIKU.ND — js/admin-settings.js (v1.5)
   Seksi Pengaturan Website — 5 tab: Identitas & Logo,
   Tampilan & Warna, Koneksi Supabase, Kontak & Sosial,
   SEO & Statistik.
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
      { id: "seo", icon: "fa-magnifying-glass-chart", label: "SEO & Statistik" }
    ];
    el.innerHTML = '<div class="a-tabs" role="tablist">' + TABS.map(function (t) {
      return '<button type="button" class="a-tab" data-tab="' + t.id + '" role="tab"><i class="fa-solid ' + t.icon + '"></i>' + t.label + "</button>";
    }).join("") + '</div><div id="set-body"></div>';
    var body = document.getElementById("set-body");
    var RENDERERS = {
      identitas: renderTabIdentitas, tampilan: renderTabTampilan, koneksi: renderTabKoneksi,
      kontak: renderTabKontak, seo: renderTabSeo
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

  /* ---- Tab 5: SEO & Statistik ---- */
  function renderTabSeo(body) {
    var s = state;
    body.innerHTML = h.panel("SEO & Statistik Beranda", "", '<div class="form-grid">' +
      h.field("SEO Title", h.inp("e-title", s.seo_title, "text"), true, "Judul pada tab browser & hasil pencarian Google (disarankan maks 60 karakter).") +
      h.field("Meta Description", h.ta("e-desc", s.seo_description, 3), true, "Ringkasan 150-160 karakter untuk hasil pencarian.") +
      h.field("Domain Produksi (canonical & Open Graph)", h.inp("e-url", s.site_url, "text", "https://www.aplikasiku.nd"), false, "Isi setelah domain final aktif — dipakai untuk canonical link, og:url, dan konsistensi sitemap.") +
      h.field("Statistik: Total Pengguna (angka animasi beranda)", h.inp("e-users", s.stats_users, "number")) +
      h.field("Statistik: Total Proyek Selesai (angka)", h.inp("e-projects", s.stats_projects, "number")) +
      '<div class="form-actions"><button class="btn btn--primary" id="e-save"><i class="fa-solid fa-floppy-disk"></i> Simpan SEO &amp; Statistik</button></div>' +
      "</div></div>");
    document.getElementById("e-save").addEventListener("click", function () {
      h.saveSettingsBtn("e-save", {
        seo_title: h.sgval("e-title"), seo_description: h.sgval("e-desc"),
        site_url: h.sgval("e-url").replace(/\/$/, ""),
        stats_users: String(Number(h.sgval("e-users")) || 0), stats_projects: String(Number(h.sgval("e-projects")) || 0)
      }, "SEO tersimpan", "Judul, deskripsi, dan statistik beranda diperbarui.", function () { UI.applyIdentity(state); });
    });
  }

  AD.registerSection("pengaturan", { title: "Pengaturan Website", icon: "fa-gear", render: renderPengaturan });
})();

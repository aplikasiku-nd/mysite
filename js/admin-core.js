/* ============================================================
   APLIKASIKU.ND — js/admin-core.js (v1.12)
   ------------------------------------------------------------
   Fondasi dashboard admin: namespace, konstanta, komponen form
   umum, pendaftaran seksi (menu), routing hash, guard login,
   PERAN ADMIN (superadmin/editor, v1.12), dan VALIDATOR
   TERPUSAT (semua aturan validasi data ada di sini).
   Modul lain mendaftarkan diri lewat APND.admin.registerSection.
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND = window.APND || {};
  APND.admin = APND.admin || {};
  var AD = APND.admin;
  var UI = APND.ui;
  var DB = window.DB;
  var Auth = window.Auth;
  var MODE = window.APLIKASIKU_MODE || "demo";
  var esc = UI.esc;

  /* State pengaturan bersama seluruh modul admin */
  AD.state = {};
  AD.user = null;
  AD.pages = {};
  /* v1.12 — peran pengguna login: "superadmin" | "editor".
     Editor: menambah/mengubah data, TIDAK boleh menghapus data,
     mengubah pengaturan website, atau mengelola tim admin.
     Penjagaan server sebenarnya ada di RLS (sql/peningkatan-v1.12.sql);
     nilai di sini untuk menyesuaikan tampilan & menghindari error. */
  AD.role = "editor";
  AD.isSuper = function () { return AD.role === "superadmin"; };
  AD.guardDelete = function (nama) {
    if (AD.isSuper()) return true;
    UI.toast("warning", "Khusus superadmin", "Menghapus " + (nama || "data") + " hanya dapat dilakukan superadmin.");
    return false;
  };

  /* =================== Konstanta =================== */
  var STATUS_PROSPEK = ["Baru", "Dihubungi", "Negosiasi", "Deal", "Tidak Lanjut"];
  var STATUS_APP = ["Tersedia", "Dalam Pengembangan", "Segera Hadir"];
  var PRICING = { gratis: "Gratis", sekali_bayar: "Sekali Bayar", langganan: "Langganan / Bulanan", konsultasi: "Hubungi untuk Penawaran" };
  var THEME_PRESETS = [
    { name: "Electric Blue (Bawaan)", primary: "#1E6FFF", dark: "#0F55D6" },
    { name: "Indigo Modern", primary: "#6366F1", dark: "#4F46E5" },
    { name: "Teal Segar", primary: "#0D9488", dark: "#0F766E" },
    { name: "Hijau Zamrud", primary: "#16A34A", dark: "#15803D" },
    { name: "Oranye Senja", primary: "#EA580C", dark: "#C2410C" },
    { name: "Maroon Elegan", primary: "#BE123C", dark: "#9F1239" }
  ];
  var LS_OVERRIDE = "apknd_supabase_override";

  /* =================== Registri seksi menu =================== */
  var SECTIONS = {};
  AD.registerSection = function (key, def) { SECTIONS[key] = def; };

  /* =================== Komponen form umum =================== */
  function openFormModal(opts) {
    var ov = document.createElement("div");
    ov.className = "modal-overlay is-open";
    ov.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' +
      '<div class="modal__head"><h3>' + esc(opts.title) + '</h3><button class="modal__close" aria-label="Tutup"><i class="fa-solid fa-xmark"></i></button></div>' +
      '<div class="modal__body"><form id="a-form" class="form-grid">' + opts.body + "</form></div>" +
      '<div class="modal__foot"><button class="btn btn--outline" data-x>Batal</button>' +
      '<button class="btn btn--primary" data-save><i class="fa-solid fa-floppy-disk"></i> ' + esc(opts.saveLabel || "Simpan") + "</button></div></div>";
    document.body.appendChild(ov);
    var form = ov.querySelector("#a-form");
    ov.querySelector(".modal__close").addEventListener("click", function () { ov.remove(); });
    ov.querySelector("[data-x]").addEventListener("click", function () { ov.remove(); });
    ov.addEventListener("click", function (e) { if (e.target === ov) ov.remove(); });
    if (opts.onMount) opts.onMount(form, ov);
    ov.querySelector("[data-save]").addEventListener("click", function () {
      var btn = this;
      opts.onSave(form, function (done) {
        btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Simpan';
        if (done !== false) ov.remove();
      }, btn);
    });
    return ov;
  }
  function field(label, inner, full, hint) {
    return '<div class="field' + (full ? " field--full" : "") + '"><label>' + label + "</label>" + inner + (hint ? '<span class="hint">' + hint + "</span>" : "") + "</div>";
  }
  function selectHTML(id, options, value, req) {
    return '<select id="' + id + '"' + (req ? " required" : "") + ">" + options.map(function (o) {
      var v = typeof o === "string" ? o : o.v; var t = typeof o === "string" ? o : o.t;
      return '<option value="' + esc(v) + '"' + (String(value) === String(v) ? " selected" : "") + ">" + esc(t) + "</option>";
    }).join("") + "</select>";
  }
  function ta(id, value, rows, ph) {
    return '<textarea id="' + id + '" rows="' + (rows || 3) + '" placeholder="' + esc(ph || "") + '">' + esc(value || "") + "</textarea>";
  }
  function inp(id, value, type, ph, req) {
    return '<input id="' + id + '" type="' + (type || "text") + '" value="' + esc(value || "") + '" placeholder="' + esc(ph || "") + '"' + (req ? " required" : "") + ">";
  }
  function lines(arr) { return (arr || []).join("\n"); }
  function toLines(v) {
    return String(v || "").split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function setBusy(btn, on, text) {
    if (!btn) return; /* pengaman: jangan crash bila tombol tidak ada */
    btn.disabled = on;
    btn.innerHTML = on ? '<i class="fa-solid fa-spinner fa-spin"></i> ' + text : btn.dataset.label;
  }
  function errToast(e) { UI.toast("error", "Terjadi kesalahan", String((e && e.message) || e)); }
  function panel(title, actions, body) {
    return '<div class="a-panel"><div class="a-panel__head"><h2>' + title + "</h2>" + (actions || "") + '</div><div class="a-panel__body">' + body + "</div></div>";
  }
  function sgval(id) { var el = document.getElementById(id); return el ? String(el.value).trim() : ""; }
  function resetThemeVars() {
    var r = document.documentElement.style;
    ["--blue", "--blue-dark", "--blue-soft", "--blue-light", "--blue-rgb"].forEach(function (k) { r.removeProperty(k); });
    document.body.classList.remove("theme-navbar-dark");
  }
  function saveSettingsBtn(btnId, payload, okTitle, okMsg, after) {
    /* v1.12: penulisan pengaturan = superadmin (RLS menegakkan di server) */
    if (!AD.isSuper()) {
      UI.toast("warning", "Khusus superadmin", "Mengubah pengaturan website hanya dapat dilakukan superadmin.");
      return;
    }
    var btn = document.getElementById(btnId);
    if (!btn) return;
    btn.dataset.label = btn.innerHTML;
    setBusy(btn, true, "Menyimpan...");
    DB.saveSettings(payload).then(function () {
      Object.assign(AD.state, payload);
      UI.toast("success", okTitle, okMsg);
      if (after) after();
      setBusy(btn, false);
    }).catch(function (e) { errToast(e); setBusy(btn, false); });
  }

  /* ---- komponen upload gambar (Supabase Storage / dataURL demo) ---- */
  function upl(id, label, hint, cur) {
    var has = !!cur;
    return '<div class="upl" data-upl="' + id + '">' +
      '<div class="upl__head"><b>' + label + '</b><span class="hint">' + hint + "</span></div>" +
      '<div class="upl__row">' +
        '<div class="upl__preview" id="' + id + '-prev">' + (has ? '<img src="' + esc(cur) + '" alt="Pratinjau">' : '<i class="fa-regular fa-image"></i>') + "</div>" +
        '<div class="upl__btns">' +
          '<input type="file" id="' + id + '-file" accept="image/*" hidden>' +
          '<button type="button" class="btn btn--outline btn--sm" id="' + id + '-pick"><i class="fa-solid fa-upload"></i> Pilih Gambar</button>' +
          '<button type="button" class="btn btn--danger btn--sm" id="' + id + '-del"' + (has ? "" : " disabled") + '><i class="fa-solid fa-trash-can"></i> Hapus</button>' +
          '<input type="hidden" id="' + id + '" value="' + esc(cur || "") + '">' +
        "</div>" +
      "</div></div>";
  }
  function bindUpl(id, afterChange) {
    var file = document.getElementById(id + "-file");
    var pick = document.getElementById(id + "-pick");
    var del = document.getElementById(id + "-del");
    var prev = document.getElementById(id + "-prev");
    var hid = document.getElementById(id);
    if (!file || !pick) return;
    pick.addEventListener("click", function () { file.click(); });
    file.addEventListener("change", function () {
      var f = file.files && file.files[0];
      if (!f) return;
      if (!/^image\//.test(f.type)) return UI.toast("error", "Bukan berkas gambar", "Pilih berkas PNG, JPG, SVG, atau WebP.");
      var isSupa = (DB.mode || window.APLIKASIKU_MODE) === "supabase";
      var maxMB = isSupa ? 2 : 0.4;
      if (f.size > maxMB * 1024 * 1024) return UI.toast("error", "Ukuran terlalu besar", "Maksimal " + (isSupa ? "2MB pada mode Supabase." : "400KB pada mode demo — kompres dulu gambarnya."));
      var labelHTML = pick.innerHTML;
      pick.disabled = true;
      pick.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Mengunggah...';
      DB.uploadImage(f, "brand").then(function (url) {
        hid.value = url;
        prev.innerHTML = '<img src="' + esc(url) + '" alt="Pratinjau">';
        del.disabled = false;
        UI.toast("success", "Gambar terunggah", "Klik tombol Simpan pada tab ini untuk menerapkan secara permanen.");
        if (afterChange) afterChange(url);
      }).catch(function (e) { errToast(e); })
        .finally(function () { pick.disabled = false; pick.innerHTML = labelHTML; file.value = ""; });
    });
    del.addEventListener("click", function () {
      hid.value = "";
      prev.innerHTML = '<i class="fa-regular fa-image"></i>';
      del.disabled = true;
      UI.toast("info", "Dihapus dari draf", "Klik tombol Simpan pada tab ini untuk menerapkan.");
      if (afterChange) afterChange("");
    });
  }

  /* =================== VALIDATOR TERPUSAT (Tingkat 2) ===================
     Semua aturan validasi data aplikasi ADA DI SINI dan dipakai oleh
     jalur TAMBAH maupun EDIT — sehingga keduanya tidak mungkin berbeda
     perilaku. Tipe data juga dinormalisasi sebelum masuk data layer. */
  var validators = {
    fail: function (title, msg) { return { ok: false, title: title, msg: msg }; },
    validateApp: function (row) {
      row = row || {};
      if (!row.name || row.name.length < 3) return validators.fail("Nama aplikasi terlalu pendek", "Isi nama aplikasi minimal 3 karakter.");
      if (!row.category_id) return validators.fail("Kategori belum dipilih", "Pilih kategori pada kolom Kategori.");
      if (!row.short_description || row.short_description.length < 10) return validators.fail("Deskripsi singkat terlalu pendek", "Tulis 1-2 kalimat (minimal 10 karakter) untuk kartu katalog.");
      if (!row.full_description || row.full_description.length < 20) return validators.fail("Deskripsi lengkap terlalu pendek", "Jelaskan aplikasi minimal 20 karakter — boleh beberapa paragraf.");
      if (!row.features || !row.features.length) return validators.fail("Fitur belum diisi", "Tulis minimal satu fitur utama (satu per baris).");
      if ((row.pricing_type === "sekali_bayar" || row.pricing_type === "langganan") && !(Number(row.price) > 0)) {
        return validators.fail("Harga belum diisi", "Tipe harga ini memerlukan angka harga lebih dari 0 — isi harga, atau ubah Tipe Harga menjadi Gratis / Hubungi untuk Penawaran.");
      }
      var urlFields = [
        ["Thumbnail", row.thumbnail_url], ["Link Demo", row.demo_url],
        ["Link Aplikasi Utama", row.application_url], ["Link Video", row.video_url]
      ];
      for (var i = 0; i < urlFields.length; i++) {
        var v = String(urlFields[i][1] || "").trim();
        if (v && !/^(https?:\/\/|data:|assets\/)/i.test(v)) {
          return validators.fail("Tautan tidak valid: " + urlFields[i][0], "Tautan harus berawalan https:// (atau hasil upload / data:). Periksa kembali kolom tersebut.");
        }
      }
      /* Normalisasi tipe data — array tetap array, angka tetap angka */
      row.features = (row.features || []).map(String);
      row.benefits = (row.benefits || []).map(String);
      row.screenshots = (row.screenshots || []).map(String);
      row.tech = (row.tech || []).map(String);
      row.price = Number(row.price) || 0;
      row.is_featured = !!row.is_featured;
      row.demo = !!row.demo;
      return { ok: true, row: row };
    }
  };
  AD.validators = validators;

  /* =================== Kerangka dashboard =================== */
  function buildSidebar() {
    var el = document.getElementById("a-nav");
    /* v1.10: urutkan menu berdasar `order` (angka kecil = atas);
       seksi tanpa order memakai 50 dan tetap stabil sesuai urutan
       pendaftaran (Array.prototype.sort bersifat stabil). */
    var keys = Object.keys(SECTIONS).sort(function (a, b) {
      return (SECTIONS[a].order || 50) - (SECTIONS[b].order || 50);
    });
    var items = keys.map(function (k) {
      return '<button class="a-nav__item" data-sec="' + k + '"><i class="fa-solid ' + SECTIONS[k].icon + '"></i>' + SECTIONS[k].title + "</button>";
    }).join("");
    el.innerHTML = '<div class="a-nav__label">Menu Admin</div>' + items;
    el.addEventListener("click", function (e) {
      var b = e.target.closest(".a-nav__item");
      if (b) location.hash = "#/" + b.dataset.sec;
    });
    document.getElementById("a-user-email").textContent = AD.user.email || "admin";
    paintRole();
    document.getElementById("a-user-ava").textContent = (AD.user.email || "A")[0].toUpperCase();
    if (MODE === "demo") {
      var d = document.getElementById("a-demo-tag");
      if (d) d.style.display = "inline-flex";
    }
    var burger = document.getElementById("a-burger");
    var side = document.getElementById("a-side");
    if (burger) burger.addEventListener("click", function () { side.classList.toggle("is-open"); });
    document.addEventListener("click", function (e) {
      if (side.classList.contains("is-open") && !side.contains(e.target) && e.target !== burger && !burger.contains(e.target)) side.classList.remove("is-open");
    });
  }
  function paintRole() {
    /* v1.12: lencana peran di samping email pengguna */
    var el = document.getElementById("a-user-email");
    if (!el || !AD.user) return;
    var role = AD.isSuper() ? "superadmin" : "editor";
    el.innerHTML = esc(AD.user.email || "admin") +
      '<span class="a-user__role a-user__role--' + role + '">' + (role === "editor" ? "Editor" : "Superadmin") + "</span>";
  }
  function buildTopbar() {
    var link = document.getElementById("a-view-site");
    if (link) link.href = "index.html";
  }
  function route() {
    var key = (location.hash.replace("#/", "") || "dashboard").split("?")[0];
    if (!SECTIONS[key]) key = "dashboard";
    document.querySelectorAll(".a-nav__item").forEach(function (b) { b.classList.toggle("is-active", b.dataset.sec === key); });
    document.querySelectorAll(".a-section").forEach(function (s) { s.classList.toggle("is-active", s.id === "sec-" + key); });
    document.getElementById("a-title").textContent = SECTIONS[key].title;
    SECTIONS[key].render();
  }
  function boot() {
    DB.getSettings().then(function (s) { Object.assign(AD.state, s || {}); }).catch(function () {});
    buildSidebar();
    buildTopbar();
    window.addEventListener("hashchange", route);
    route();
    document.getElementById("a-logout").addEventListener("click", function () {
      UI.confirmModal({ title: "Keluar?", message: "Anda akan keluar dari dashboard admin.", yesLabel: "Keluar", danger: true }).then(function (ok) {
        if (ok) Auth.signOut().then(function () { location.href = "login.html"; });
      });
    });
  }

  /* Dipanggil oleh js/admin.js (bootstrap, file admin TERAKHIR) */
  AD.start = function () {
    Auth.getSession().then(function (session) {
      if (!session) { location.href = "login.html"; return; }
      AD.user = session.user;
      /* v1.12: peroleh peran sebelum dashboard digambar */
      var roleP = (MODE === "demo")
        ? Promise.resolve("superadmin")
        : DB.getMyRole(AD.user.id).catch(function () { return "editor"; });
      roleP.then(function (r) { AD.role = (r === "superadmin") ? "superadmin" : "editor"; paintRole(); });
      if (Auth.isAdmin) Auth.isAdmin().then(function (ok) { if (!ok && MODE === "supabase") { location.href = "login.html"; return; } boot(); })
        .catch(function () { if (MODE === "supabase") location.href = "login.html"; else boot(); });
      else boot();
    });
    Auth.onChange(function (session) {
      if (!session && location.pathname.indexOf("admin.html") > -1) location.href = "login.html";
    });
  };

  /* =================== Ekspor helper bersama =================== */
  AD.constants = { STATUS_PROSPEK: STATUS_PROSPEK, STATUS_APP: STATUS_APP, PRICING: PRICING };

  /* ---- Ekspor CSV (v1.8) — dipakai modul Prospek & lainnya ----
     Pemisah titik-koma (Excel Indonesia memakai koma sebagai tanda
     desimal, sehingga koma tidak bisa jadi pemisah kolom), BOM UTF-8
     + akhir baris CRLF agar file terbuka rapi di Excel/Sheets. */
  function exportCSV(filename, header, rows) {
    function cell(v) {
      var s = String(v == null ? "" : v);
      return /[",;\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    var out = [header.map(cell).join(";")].concat(
      (rows || []).map(function (r) { return r.map(cell).join(";"); })
    ).join("\r\n");
    var blob = new Blob(["\uFEFF" + out], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  AD.exportCSV = exportCSV;
  AD.h = {
    field: field, selectHTML: selectHTML, ta: ta, inp: inp,
    lines: lines, toLines: toLines, setBusy: setBusy, errToast: errToast,
    panel: panel, openFormModal: openFormModal, sgval: sgval,
    upl: upl, bindUpl: bindUpl, saveSettingsBtn: saveSettingsBtn,
    resetThemeVars: resetThemeVars,
    THEME_PRESETS: THEME_PRESETS, LS_OVERRIDE: LS_OVERRIDE
  };
  window.__ADMIN = { state: AD.state }; /* alias kompatibilitas lama */
})();

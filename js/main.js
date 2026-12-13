/* ============================================================
   APLIKASIKU.ND — js/main.js (v1.6)
   Bootstrap halaman publik (dipanggil TERAKHIR setelah core.js
   dan modul halaman):
     1. Registrasi service worker (PWA)
     2. Muat pengaturan + kategori -> applyGlobalUI
     3. Jalankan inisialisasi halaman sesuai <body data-page>
        lewat registry window.APND.pages
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.ui) return;
  var UI = APND.ui;
  var DB = window.DB;
  var state = APND.state;

  /* ============ PWA: registrasi Service Worker ============
     Hanya aktif di https atau localhost; di file:// diabaikan. */
  if ("serviceWorker" in navigator &&
      (location.protocol === "https:" || location.hostname === "localhost" ||
       location.hostname === "127.0.0.1")) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {
        /* pendaftaran gagal (mis. lingkungan tanpa SW): situs tetap berjalan */
      });
    });
  }

  function boot() {
    UI.initNavbar();
    document.querySelectorAll("[data-nav]").forEach(function (a) {
      if (a.dataset.nav === document.body.dataset.page) { a.classList.add("is-active"); a.setAttribute("aria-current", "page"); }
    });
    /* PENTING: kegagalan memuat pengaturan/kategori TIDAK BOLEH membatalkan
       boot halaman — kalau dibatalkan, initLogin tidak pernah terpasang dan
       tombol "Masuk" mati (tidak bereaksi). Karena itu tiap Promise diberi
       .catch sendiri; error hanya dilaporkan sebagai toast peringatan. */
    Promise.all([
      DB.getSettings().catch(function (e) {
        console.warn("Pengaturan gagal dimuat:", e);
        UI.toast("warning", "Pengaturan gagal dimuat",
          String(e.message || e) + " — website tetap berjalan dengan pengaturan bawaan. " +
          "Bila pesannya 'permission denied', jalankan sql/perbaikan-policy.sql di Supabase SQL Editor, lalu muat ulang (Ctrl+Shift+R).");
        return {};
      }),
      DB.getCategories().catch(function () { return []; })
    ]).then(function (res) {
      state.settings = res[0] || {};
      state.categories = res[1] || [];
      UI.applyGlobalUI();
      var fc = document.getElementById("footer-cats");
      if (fc) fc.innerHTML = state.categories.slice(0, 6).map(function (c) {
        return '<li><a href="katalog.html?kategori=' + UI.esc(c.slug) + '"><i class="fa-solid fa-angle-right"></i>' + UI.esc(c.name.split("(")[0].trim()) + "</a></li>";
      }).join("");
      var pageInit = APND.pages && APND.pages[document.body.dataset.page];
      if (typeof pageInit === "function") pageInit();
      UI.initReveal();
      UI.initFaqAccordion();
    }).catch(function (e) {
      console.error(e);
      UI.toast("error", "Gagal memuat pengaturan", String(e.message || e));
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();

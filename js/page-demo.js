/* ============================================================
   APLIKASIKU.ND — js/page-demo.js (v1.6)
   Viewer demo (halaman demo.html): menjalankan file index.html
   demo di dalam iframe sandbox. Konten diambil dari tabel
   app_demos — tidak ada tautan file langsung; tombol unduh hanya
   tampil bila admin mengizinkan.
   Sandbox menyertakan allow-same-origin agar demo yang memakai
   localStorage/sessionStorage tetap jalan (sebelumnya SecurityError
   membuat demo macet di layar pemuatannya sendiri). Lapisan kedua:
   injectStorageFallback menyisipkan penyimpanan RAM bila peramban
   masih memblokir penyimpanan.
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.ui) return;
  var UI = APND.ui;
  var DB = window.DB;
  var state = APND.state;
  var demoTools = APND.demoTools;

  function initDemoViewer() {
    var id = UI.qs("app");
    var mount = document.getElementById("demo-mount");
    function fail(icon, title, msg) {
      var tb = document.getElementById("dv-topbar");
      if (tb) tb.style.display = "none";
      var fb = document.getElementById("dv-framebox");
      if (fb) fb.style.display = "none";
      if (mount) mount.innerHTML = UI.emptyStateHTML(icon, title, msg, '<a class="btn btn--primary" href="katalog.html">Kembali ke Katalog</a>');
    }
    if (!id) {
      fail("fa-file-circle-question", "Aplikasi tidak ditemukan", "Tidak ada parameter aplikasi pada tautan ini.");
      return;
    }
    mount.innerHTML = '<div class="skeleton" style="height:70vh"></div>';
    Promise.all([
      typeof DB.getApplicationById === "function" ? DB.getApplicationById(id) : Promise.resolve(null),
      DB.getDemoByApp(id, true)
    ]).then(function (res) {
      var app = res[0], demo = res[1];
      var name = (app && app.name) || "Aplikasi";
      document.title = "Demo " + name + " — " + (state.settings.site_name || "Aplikasiku.nd");
      if (!demo || !demo.content) {
        fail("fa-flask-vial", "Demo belum tersedia", "Aplikasi ini belum memiliki file demo yang terpasang oleh admin.");
        return;
      }
      document.getElementById("dv-name").textContent = name;
      var st = document.getElementById("dv-status");
      if (st && app && app.status) st.textContent = app.status;
      var back = document.getElementById("dv-back");
      if (back && app && app.slug) back.href = UI.detailHref(app.slug);
      var dl = document.getElementById("dv-download");
      var note = document.getElementById("dv-note");
      if (demo.allow_download) {
        if (dl) {
          dl.style.display = "";
          dl.addEventListener("click", function () {
            demoTools.triggerDownload(demo.content, demo.file_name || "index.html");
            UI.toast("success", "Unduhan dimulai", demo.file_name || "index.html");
          });
        }
        if (note) note.textContent = "Demo berjalan di dalam frame terisolasi (localStorage demo berfungsi normal). File demo juga dapat diunduh sesuai izin admin.";
      } else {
        if (dl) dl.style.display = "none";
        if (note) note.textContent = "Demo berjalan di dalam frame terisolasi (localStorage demo berfungsi normal). Unduhan file dinonaktifkan oleh admin — Anda hanya dapat mencobanya di halaman ini.";
      }
      var mount2 = document.getElementById("demo-mount");
      if (mount2) mount2.innerHTML = "";
      var box = document.getElementById("dv-framebox");
      if (box) box.style.display = "flex";
      var frame = document.getElementById("dv-frame");
      if (frame) frame.srcdoc = demoTools.injectStorageFallback(demo.content);
    }).catch(function (e) {
      /* Pesan teknis (mis. "invalid input syntax for type uuid") jangan
         ditampilkan mentah ke pengunjung — terjemahkan jadi bahasa ramah. */
      var raw = String((e && e.message) || e || "");
      if (/uuid|invalid input syntax/i.test(raw)) {
        fail("fa-file-circle-question", "Tautan demo tidak valid",
          "Alamat yang Anda buka tidak mengarah ke aplikasi mana pun. Buka katalog lalu pilih tombol Demo pada aplikasi yang diinginkan.");
        return;
      }
      fail("fa-triangle-exclamation", "Gagal memuat demo", raw);
    });
  }

  APND.pages.demo = initDemoViewer;
})();

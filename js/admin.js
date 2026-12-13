/* ============================================================
   APLIKASIKU.ND — js/admin.js (v1.5 — bootstrap)
   File admin TERAKHIR yang dimuat: hanya menjalankan start().
   Seluruh logika ada di:
     admin-core.js       -> namespace, komponen, routing, validator
     admin-dashboard.js  -> dashboard + kategori
     admin-apps.js       -> manajemen aplikasi
     admin-prospek.js    -> manajemen prospek
     admin-konten.js     -> konten (hero/CTA/testimoni/FAQ) + blog
     admin-settings.js   -> pengaturan website (5 tab)
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.admin) return;
  APND.admin.start();
})();

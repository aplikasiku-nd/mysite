/* ============================================================
   APLIKASIKU.ND — sw.js (Service Worker / PWA-001)
   ------------------------------------------------------------
   Strategi cache:
   - Navigasi halaman  : network-first, fallback ke cache lalu 404.html
   - Aset statis       : cache-first, lalu jaringan + simpan ke cache
   - Permintaan lintas origin (CDN font, Supabase API) : tidak disentuh
   ------------------------------------------------------------
   PENTING: setiap rilis versi baru (lihat CHANGELOG.md), naikkan
   angka pada CACHE di bawah ini agar cache lama otomatis dibuang,
   dan sesuaikan daftar PRECACHE bila ada file versi baru (?v=x.y).
   ============================================================ */

var CACHE = "aplikasiku-nd-v1.12.1";

var PRECACHE = [
  "index.html",
  "katalog.html",
  "kategori.html",
  "layanan.html",
  "tentang.html",
  "kontak.html",
  "blog.html",
  "detail.html",
  "demo.html",
  "login.html",
  "admin.html",
  "kebijakan-privasi.html",
  "syarat-ketentuan.html",
  "404.html",
  "offline.html",
  "manifest.webmanifest",
  "css/style.css?v=1.12",
  "js/config.js?v=1.12.1",
  "js/demo-data.js?v=1.12",
  "js/supabase.js?v=1.12",
  "js/core.js?v=1.12.1",
  "js/main.js?v=1.12",
  "js/page-home.js?v=1.11",
  "js/page-katalog.js?v=1.11",
  "js/page-detail.js?v=1.11",
  "js/page-demo.js?v=1.11",
  "js/page-kontak.js?v=1.12",
  "js/page-blog.js?v=1.11",
  "js/page-login.js?v=1.11",
  "js/admin-core.js?v=1.12",
  "js/charts.js?v=1.11",
  "js/admin-dashboard.js?v=1.12",
  "js/admin-notifikasi.js?v=1.11.1",
  "js/admin-audit.js?v=1.12",
  "js/admin-ringkasan.js?v=1.11.1",
  "js/admin-apps.js?v=1.12",
  "js/admin-prospek.js?v=1.12",
  "js/admin-konten.js?v=1.12",
  "js/admin-settings.js?v=1.12.1",
  "js/admin.js?v=1.11",
  "assets/img/logo.svg",
  "assets/img/logo-white.svg",
  "assets/img/logo-mark.svg",
  "assets/img/favicon.svg",
  "assets/img/icons/icon-192.png",
  "assets/img/icons/icon-512.png",
  "assets/img/icons/apple-touch-icon.png",
  "favicon.ico",
  "assets/img/icons/maskable-512.png"
];

/* Install: precache semua inti (satu file gagal tidak menggagalkan semua) */
self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(
        PRECACHE.map(function (url) {
          return cache.add(url).catch(function () {
            /* file hilang/tidak sedia: lewati, jangan blokir install */
          });
        })
      );
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

/* Activate: buang cache versi lama, ambil alih kontrol */
self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key !== CACHE) return caches.delete(key);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

/* Fetch */
self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;

  var url = new URL(req.url);

  /* Hanya proses permintaan same-origin (font CDN & Supabase dilewati) */
  if (url.origin !== self.location.origin) return;

  /* Jangan pernah cache endpoint data dinamis */
  if (url.pathname.indexOf("/rest/v1") !== -1 ||
      url.pathname.indexOf("/storage/v1") !== -1 ||
      url.pathname.indexOf("/auth/v1") !== -1) {
    return;
  }

  /* Navigasi halaman: network-first, fallback cache, lalu 404.html */
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match("offline.html").then(function (off) { return off || caches.match("404.html"); });
        });
      })
    );
    return;
  }

  /* Aset statis: cache-first */
  event.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      });
    })
  );
});

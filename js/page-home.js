/* ============================================================
   APLIKASIKU.ND — js/page-home.js (v1.11)
   Logika halaman beranda: hero, unggulan, testimoni, statistik
   JUJUR (v1.11 — dihitung otomatis dari data katalog nyata).
   Modul klasik dengan namespace eksplisit window.APND.
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.ui) return;
  var UI = APND.ui;
  var DB = window.DB;
  var state = APND.state;

  function initHome() {
    var s = state.settings;
    var heroTitle = document.querySelector("[data-hero-title]");
    var heroDesc = document.querySelector("[data-hero-desc]");
    if (heroTitle) heroTitle.innerHTML = UI.esc(s.hero_headline || "").replace(/Lebih Mudah\.$/, "<em>Lebih Mudah.</em>");
    if (heroDesc) heroDesc.textContent = s.hero_subheadline || "";
    var ctaH = document.querySelector("[data-cta-headline]"); if (ctaH) ctaH.textContent = s.cta_headline || "";
    var ctaD = document.querySelector("[data-cta-desc]"); if (ctaD) ctaD.textContent = s.cta_description || "";

    var grid = document.getElementById("featured-grid");
    if (grid) {
      DB.getApplications({ featuredOnly: true, limit: 3, sort: "newest" }).then(function (r) {
        if (!r.items.length) {
          return DB.getApplications({ limit: 3 }).then(function (r2) { paint(r2.items); });
        }
        paint(r.items);
        function paint(items) { grid.innerHTML = items.map(function (a) { return UI.appCardHTML(a); }).join(""); }
      }).catch(function (e) { grid.innerHTML = UI.emptyStateHTML("fa-triangle-exclamation", "Gagal memuat", "Coba muat ulang halaman."); console.error(e); });
    }
    var tg = document.getElementById("testi-grid");
    if (tg) {
      DB.getTestimonials(true).then(function (list) {
        tg.innerHTML = list.slice(0, 3).map(function (t) {
          var stars = "★★★★★".slice(0, t.rating || 5) + "☆☆☆☆☆".slice(0, 5 - (t.rating || 5));
          var initials = (t.customer_name || "?").split(" ").map(function (w) { return w[0]; }).slice(0, 2).join("").toUpperCase();
          return '<div class="testi-card reveal"><div class="stars">' + stars + '</div><blockquote>"' + UI.esc(t.content) + '"</blockquote>' +
            '<div class="testi-card__who"><div class="testi-card__ava">' + UI.esc(initials) + "</div><div><b>" + UI.esc(t.customer_name) + "</b><span>" + UI.esc(t.organization || "") + "</span></div></div></div>";
        }).join("");
        UI.initReveal();
      });
    }
    Promise.all([DB.getApplications({ limit: 500 }), DB.getCategories()]).then(function (res) {
      var apps = res[0].items || res[0];
      var cats = res[1];
      /* v1.11 — statistik beranda JUJUR: seluruh angka dihitung dari
         data katalog nyata (Mode Demo / Supabase), bukan angka yang
         diketik manual.
         - Total Aplikasi  : jumlah aplikasi terdaftar
         - Total Kategori  : jumlah kategori terdaftar
         - Proyek Selesai  : aplikasi berstatus "Tersedia" (sudah jadi
           & siap dipakai — satu aplikasi selesai = satu proyek)
         - Total Dilihat   : akumulasi view_count seluruh aplikasi
         Chip di hero visual juga diisi angka nyata yang sama. */
      var ready = apps.filter(function (a) { return a.status === "Tersedia"; }).length;
      var views = apps.reduce(function (s, a) { return s + (Number(a.view_count) || 0); }, 0);
      var set = function (id, val) { var el = document.getElementById(id); if (el) el.dataset.count = val; };
      set("stat-apps", apps.length); set("stat-cats", cats.length);
      set("stat-projects", ready); set("stat-views", views);
      var chip = function (id, n, label) { var el = document.getElementById(id); if (el) el.textContent = n.toLocaleString("id-ID") + " " + label; };
      chip("chip-apps", apps.length, "Aplikasi"); chip("chip-cats", cats.length, "Kategori");
      UI.initCountUp();
    }).catch(function (e) { console.error("Gagal memuat statistik beranda:", e); });
    UI.renderFaqList([], null);
  }

  APND.pages.home = initHome;
})();

/* ============================================================
   APLIKASIKU.ND — js/page-katalog.js (v1.6)
   Logika halaman katalog (pencarian, filter, urutkan, grid/list,
   load more) dan halaman kategori.
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.ui) return;
  var UI = APND.ui;
  var DB = window.DB;
  var state = APND.state;

  /* ---------- KATALOG ---------- */
  function initKatalog() {
    var grid = document.getElementById("app-grid");
    var chips = document.getElementById("cat-chips");
    var search = document.getElementById("search-input");
    var statusSel = document.getElementById("filter-status");
    var sortSel = document.getElementById("sort-select");
    var moreBtn = document.getElementById("load-more");
    var info = document.getElementById("result-info");
    var LIMIT = 6;
    var st = { q: UI.qs("q"), category: UI.qs("kategori"), status: UI.qs("status"), sort: UI.qs("urut") || "newest", view: UI.qs("tampil") === "list" ? "list" : "grid", page: 0, total: 0 };

    function syncURL() {
      var p = new URLSearchParams();
      if (st.q) p.set("q", st.q);
      if (st.category) p.set("kategori", st.category);
      if (st.status) p.set("status", st.status);
      if (st.sort !== "newest") p.set("urut", st.sort);
      if (st.view === "list") p.set("tampil", "list");
      history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : ""));
    }
    function paintChips() {
      var html = '<button class="chip' + (!st.category ? " is-active" : "") + '" data-cat="">Semua</button>';
      html += state.categories.map(function (c) {
        return '<button class="chip' + (st.category === c.slug ? " is-active" : "") + '" data-cat="' + UI.esc(c.slug) + '">' + UI.esc(c.name.split("(")[0].trim()) + "</button>";
      }).join("");
      chips.innerHTML = html;
      chips.querySelectorAll(".chip").forEach(function (b) {
        b.addEventListener("click", function () {
          st.category = b.dataset.cat; st.page = 0;
          chips.querySelectorAll(".chip").forEach(function (x) { x.classList.remove("is-active"); });
          b.classList.add("is-active");
          syncURL(); load(true);
        });
      });
    }
    function load(reset) {
      moreBtn.disabled = true;
      if (reset) { grid.innerHTML = UI.skeletonCards(6); moreBtn.style.display = "none"; }
      var opt = { q: st.q, category: st.category, status: st.status, sort: st.sort, limit: LIMIT, offset: st.page * LIMIT };
      DB.getApplications(opt).then(function (r) {
        st.total = r.total;
        var html = r.items.map(function (a) { return UI.appCardHTML(a); }).join("");
        if (reset) grid.innerHTML = html; else grid.insertAdjacentHTML("beforeend", html);
        var shown = Math.min((st.page + 1) * LIMIT, r.total);
        info.innerHTML = r.total ? "Menampilkan <b>" + shown + "</b> dari <b>" + r.total + "</b> aplikasi" : "";
        grid.classList.toggle("app-grid--list", st.view === "list");
        grid.classList.toggle("app-grid", true);
        if (!r.items.length && reset) {
          grid.innerHTML = "";
          grid.insertAdjacentHTML("beforeend", '<div style="grid-column:1/-1">' + UI.emptyStateHTML("fa-magnifying-glass", "Aplikasi tidak ditemukan", "Coba ubah kata kunci pencarian atau reset filter.", '<button class="btn btn--outline" id="reset-filter"><i class="fa-solid fa-rotate-left"></i> Reset Filter</button>') + "</div>");
          var rf = document.getElementById("reset-filter");
          if (rf) rf.addEventListener("click", function () {
            st.q = ""; st.category = ""; st.status = ""; search.value = ""; statusSel.value = ""; paintChips(); syncURL(); load(true);
          });
        }
        moreBtn.style.display = r.hasMore ? "inline-flex" : "none";
        moreBtn.disabled = false;
      }).catch(function (e) {
        grid.innerHTML = "";
        grid.insertAdjacentHTML("beforeend", '<div style="grid-column:1/-1">' + UI.emptyStateHTML("fa-triangle-exclamation", "Gagal memuat katalog", String(e.message || e), "") + "</div>");
        moreBtn.disabled = false;
      });
    }
    DB.getCategories().then(function (cats) {
      state.categories = cats; paintChips();
      if (st.status) statusSel.value = st.status;
      if (st.sort) sortSel.value = st.sort;
      if (st.q) search.value = st.q;
      if (st.view === "list") { document.getElementById("view-list").classList.add("is-active"); document.getElementById("view-grid").classList.remove("is-active"); }
      var t = document.querySelector(".page-hero h1");
      if (st.category) {
        var c = cats.find(function (x) { return x.slug === st.category; });
        if (c && t) t.textContent = "Katalog: " + c.name;
      }
      load(true);
    });
    var deb;
    search.addEventListener("input", function () {
      clearTimeout(deb);
      deb = setTimeout(function () { st.q = search.value.trim(); st.page = 0; syncURL(); load(true); }, 320);
    });
    statusSel.addEventListener("change", function () { st.status = statusSel.value; st.page = 0; syncURL(); load(true); });
    sortSel.addEventListener("change", function () { st.sort = sortSel.value; st.page = 0; syncURL(); load(true); });
    document.getElementById("view-grid").addEventListener("click", function () {
      st.view = "grid"; document.getElementById("view-grid").classList.add("is-active");
      document.getElementById("view-list").classList.remove("is-active"); grid.classList.remove("app-grid--list"); syncURL();
    });
    document.getElementById("view-list").addEventListener("click", function () {
      st.view = "list"; document.getElementById("view-list").classList.add("is-active");
      document.getElementById("view-grid").classList.remove("is-active"); grid.classList.add("app-grid--list"); syncURL();
    });
    moreBtn.addEventListener("click", function () { st.page++; load(false); });
  }

  /* ---------- KATEGORI ---------- */
  function initKategori() {
    var grid = document.getElementById("cat-grid");
    DB.getCategories().then(function (cats) {
      grid.innerHTML = cats.map(function (c) {
        return '<a class="cat-card reveal" href="katalog.html?kategori=' + UI.esc(c.slug) + '">' +
          '<div class="cat-card__icon"><i class="' + UI.esc(c.icon || "fa-solid fa-layer-group") + '"></i></div>' +
          "<div><h3>" + UI.esc(c.name) + "</h3><p>" + UI.esc(c.description || "") + '</p><span class="cat-card__count">' + (c.app_count || 0) + " aplikasi</span></div></a>";
      }).join("");
      UI.initReveal();
    });
  }

  APND.pages.katalog = initKatalog;
  APND.pages.kategori = initKategori;
})();

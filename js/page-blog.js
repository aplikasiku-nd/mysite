/* ============================================================
   APLIKASIKU.ND — js/page-blog.js (v1.5)
   Logika halaman blog: daftar artikel + pembaca artikel tunggal.
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.ui) return;
  var UI = APND.ui;
  var DB = window.DB;
  var state = APND.state;

  function initBlog() {
    var slug = UI.qs("slug");
    if (slug) return renderPost(slug);
    var grid = document.getElementById("post-grid");
    DB.getPosts({ publishedOnly: true }).then(function (posts) {
      if (!posts.length) { grid.innerHTML = '<div style="grid-column:1/-1">' + UI.emptyStateHTML("fa-newspaper", "Belum ada artikel", "Artikel edukasi akan dipublikasikan di sini.") + "</div>"; return; }
      grid.innerHTML = posts.map(function (p) {
        return '<article class="post-card reveal">' +
          '<div class="post-card__media"><i class="fa-solid fa-feather-pointed"></i></div>' +
          '<div class="post-card__body">' +
            '<div class="post-card__meta"><b>Artikel</b><span>' + UI.fmtDate(p.published_at || p.created_at) + "</span></div>" +
            "<h3>" + UI.esc(p.title) + "</h3><p>" + UI.esc(p.excerpt) + "</p>" +
            '<a class="read" href="blog.html?slug=' + UI.esc(p.slug) + '">Baca selengkapnya <i class="fa-solid fa-arrow-right"></i></a>' +
          "</div></article>";
      }).join("");
      UI.initReveal();
    });
  }
  function renderPost(slug) {
    DB.getPosts({ publishedOnly: true, slug: slug }).then(function (p) {
      var mount = document.getElementById("post-single");
      var gridWrap = document.getElementById("blog-list");
      if (gridWrap) gridWrap.style.display = "none";
      if (!p) { mount.innerHTML = UI.emptyStateHTML("fa-newspaper", "Artikel tidak ditemukan", "Artikel yang Anda cari tidak tersedia.", '<a class="btn btn--primary" href="blog.html">Semua Artikel</a>'); return; }
      document.title = p.title + " — " + (state.settings.site_name || "Aplikasiku.nd");
      var body = String(p.content || "").split(/\n\n+/).filter(Boolean).map(function (par) {
        var lines = par.split("\n");
        if (lines.every(function (l) { return /^\s*[-•]/.test(l); })) {
          return "<ul>" + lines.map(function (l) { return '<li><i class="fa-solid fa-circle-check"></i>' + UI.esc(l.replace(/^\s*[-•]\s*/, "")) + "</li>"; }).join("") + "</ul>";
        }
        return "<p>" + lines.map(function (l) { return UI.esc(l); }).join("<br>") + "</p>";
      }).join("");
      mount.innerHTML = '<nav class="breadcrumb breadcrumb--light"><a href="blog.html">Blog</a><i class="fa-solid fa-chevron-right"></i><span class="is-current">' + UI.esc(p.title) + "</span></nav>" +
        '<article class="post-body"><h1>' + UI.esc(p.title) + '</h1><div class="meta">Dipublikasikan ' + UI.fmtDate(p.published_at || p.created_at) + "</div>" + body +
        '<div style="margin-top:28px;padding-top:20px;border-top:1px solid var(--border)"><a class="btn btn--wa" target="_blank" rel="noopener" href="' + UI.waLink("Halo, saya ingin konsultasi setelah membaca artikel: " + p.title) + '"><i class="fa-brands fa-whatsapp"></i> Diskusikan dengan Kami</a></div></article>';
    });
  }

  APND.pages.blog = initBlog;
})();

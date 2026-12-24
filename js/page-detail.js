/* ============================================================
   APLIKASIKU.ND — js/page-detail.js (v1.6)
   Logika halaman detail aplikasi: konten, screenshot + lightbox,
   video embed, JSON-LD, unduh demo, aplikasi terkait.
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.ui) return;
  var UI = APND.ui;
  var DB = window.DB;
  var CFG = window.APLIKASIKU_CONFIG || {};
  var state = APND.state;
  /* embedVideoUrl kini bagian resmi APND.ui (core.js) */
  var embedVideoUrl = UI.embedVideoUrl;
  var demoTools = APND.demoTools;

  function initDetail() {
    var slug = UI.qs("id") || UI.pathSlug();
    var main = document.getElementById("detail-main");
    if (!slug) {
      main.innerHTML = UI.emptyStateHTML("fa-file-circle-question", "Aplikasi tidak ditemukan", "Tidak ada parameter aplikasi pada tautan ini.", '<a class="btn btn--primary" href="katalog.html">Kembali ke Katalog</a>');
      return;
    }
    main.innerHTML = '<div class="skeleton" style="height:320px"></div><div class="skeleton" style="height:180px;margin-top:20px"></div>';
    DB.getApplication(slug).then(function (app) {
      if (!app) {
        main.innerHTML = UI.emptyStateHTML("fa-file-circle-question", "Aplikasi tidak ditemukan", "Aplikasi yang Anda cari tidak tersedia atau sudah dipindahkan.", '<a class="btn btn--primary" href="katalog.html">Lihat Semua Aplikasi</a>');
        return;
      }
      UI.applySEO(app);
      DB.incrementView(app.id);
      document.getElementById("crumb-name").textContent = app.name;
      var crumb2 = document.getElementById("crumb-name2");
      if (crumb2) crumb2.textContent = app.name;
      document.title = app.name + " — " + (state.settings.site_name || "Aplikasiku.nd");
      var p = UI.priceInfo(app);
      main.innerHTML =
        '<div class="detail-cover">' + UI.imgTag(app.thumbnail_url, "Thumbnail aplikasi " + app.name, "detail-cover-img") + "</div>" +
        section("fa-circle-info", "Deskripsi Aplikasi", paras(app.full_description)) +
        section("fa-lightbulb", "Latar Belakang Kebutuhan", paras(app.background)) +
        section("fa-hand-holding-heart", "Manfaat Aplikasi", '<ul class="check-list">' + checks(app.benefits) + "</ul>") +
        section("fa-list-check", "Fitur Lengkap", '<ul class="check-list">' + checks(app.features) + "</ul>") +
        shotSection(app) +
        videoSection(app) +
        section("fa-microchip", "Teknologi yang Digunakan", '<div class="tech-tags">' + (app.tech || []).map(function (t) { return "<span>" + UI.esc(t) + "</span>"; }).join("") + "</div>");

      var side = document.getElementById("detail-side");
      side.innerHTML =
        '<div class="side-card">' +
          '<div class="side-card__label">Harga</div><div class="side-card__price">' + p.main + " <small>" + p.small + "</small></div><hr>" +
          '<div class="side-card__row"><span>Status</span><b>' + UI.esc(app.status) + "</b></div>" +
          (app.category ? '<div class="side-card__row"><span>Kategori</span><b>' + UI.esc(app.category.name.split("(")[0].trim()) + "</b></div>" : "") +
          '<div class="side-card__row"><span>Dilihat</span><b>' + (app.view_count || 0) + " kali</b></div>" +
          (app.target_users ? '<div class="side-card__row" style="align-items:flex-start"><span>Target</span><b style="max-width:210px">' + UI.esc(app.target_users) + "</b></div>" : "") +
          "<hr>" +
          (app.has_demo
            ? '<a class="btn btn--primary btn--block" href="demo.html?app=' + encodeURIComponent(app.id) + '"><i class="fa-solid fa-flask"></i> Coba Demo</a>' +
              (app.demo_allow_download
                ? '<button class="btn btn--outline btn--block" id="dl-demo" type="button"><i class="fa-solid fa-download"></i> Unduh Demo (index.html)</button>'
                : "")
            : (app.demo_url
              ? '<a class="btn btn--primary btn--block" href="' + UI.esc(app.demo_url) + '" target="_blank" rel="noopener"><i class="fa-solid fa-play"></i> Coba Demo</a>'
              : '<a class="btn btn--primary btn--block" target="_blank" rel="noopener" href="' + UI.waLink(UI.waAppMsg(app.name)) + '"><i class="fa-brands fa-whatsapp"></i> Coba Demo via WhatsApp</a>')) +
          '<a class="btn btn--navy btn--block" href="kontak.html?app=' + encodeURIComponent(app.slug) + '"><i class="fa-solid fa-cart-shopping"></i> Pesan Aplikasi</a>' +
          '<a class="btn btn--wa btn--block" target="_blank" rel="noopener" href="' + UI.waLink(UI.waAppMsg(app.name)) + '"><i class="fa-brands fa-whatsapp"></i> Konsultasi WhatsApp</a>' +
          (app.application_url ? '<a class="btn btn--outline btn--block" href="' + UI.esc(app.application_url) + '" target="_blank" rel="noopener"><i class="fa-solid fa-up-right-from-square"></i> Buka Aplikasi Utama</a>' : "") +
          '<div class="demo-note"><i class="fa-solid fa-flask"></i><span>' +
            (app.has_demo
              ? "Demo tersedia berupa file index.html yang dijalankan pada halaman viewer terisolasi" +
                (app.demo_allow_download ? " dan boleh diunduh sesuai izin admin." : " — unduhan file dinonaktifkan oleh admin.")
              : (app.demo
                ? "Aplikasi ini merupakan data contoh (" + UI.esc(app.status) + "). Hubungi kami untuk mengatur sesi demo nyata dan penawaran harga."
                : "Informasi harga dapat berubah. Hubungi kami untuk penawaran resmi sesuai kebutuhan Anda.")) +
          "</span></div>" +
        "</div>";

      injectJSONLD(app, p);
      DB.getApplications({ category: app.category ? app.category.slug : "", excludeId: app.id, limit: 3, sort: "popular" })
        .then(function (r) {
          var rg = document.getElementById("related-grid");
          if (!r.items.length) { rg.closest(".section").style.display = "none"; return; }
          rg.innerHTML = r.items.map(function (a) { return UI.appCardHTML(a); }).join("");
        });
      function paras(txt) { return String(txt || "").split(/\n\n+/).filter(Boolean).map(function (x) { return "<p>" + UI.esc(x).replace(/\n/g, "<br>") + "</p>"; }).join(""); }
      function checks(arr) { return (arr || []).map(function (f) { return '<li><i class="fa-solid fa-circle-check"></i>' + UI.esc(f) + "</li>"; }).join(""); }
      function section(icon, title, body) {
        return '<section class="detail-section reveal"><h2><i class="fa-solid ' + icon + '"></i>' + title + "</h2>" + body + "</section>";
      }
      function shotSection(app) {
        var shots = app.screenshots || [];
        if (!shots.length) return "";
        return '<section class="detail-section reveal"><h2><i class="fa-solid fa-images"></i>Screenshot Aplikasi</h2><div class="gallery">' +
          shots.map(function (u, i) { return '<img src="' + UI.esc(u) + '" alt="Screenshot ' + (i + 1) + " aplikasi " + app.name + '" loading="lazy" data-shot>' + ""; }).join("") +
          "</div></section>";
      }
      function videoSection(app) {
        if (!app.video_url) return "";
        var src = embedVideoUrl(app.video_url);
        if (!src) {
          /* Tautan tidak dapat dikonversi — jangan tampilkan iframe yang
             pasti "menolak untuk terhubung"; tawarkan tautan + petunjuk. */
          return '<section class="detail-section reveal"><h2><i class="fa-solid fa-circle-play"></i>Video Demonstrasi</h2>' +
            '<div class="auth-note" style="text-align:left"><i class="fa-solid fa-circle-info"></i> <b>Tautan video belum berbentuk embed.</b> ' +
            '<a href="' + UI.esc(app.video_url) + '" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i> Buka video di tab baru</a>. ' +
            'Perbaiki di panel admin: gunakan tautan YouTube bentuk <code>youtube.com/watch?v=…</code>, <code>youtu.be/…</code>, atau <code>youtube.com/shorts/…</code>, ' +
            'video harus Publik/Tidak Terdaftar dan mengizinkan penyematan (Allow embedding).</div></section>';
        }
        return '<section class="detail-section reveal"><h2><i class="fa-solid fa-circle-play"></i>Video Demonstrasi</h2>' +
          '<div style="aspect-ratio:16/9;border-radius:14px;overflow:hidden"><iframe src="' + src + '" title="Video demo ' + UI.esc(app.name) + '" style="width:100%;height:100%;border:0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div></section>';
      }
      function injectJSONLD(app, p) {
        var ld = document.getElementById("jsonld-app");
        var data = {
          "@context": "https://schema.org", "@type": "SoftwareApplication",
          name: app.name, description: app.short_description,
          applicationCategory: app.category ? app.category.name : "BusinessApplication",
          operatingSystem: "Web", url: (CFG.SITE_URL || "") + "/detail.html?id=" + app.slug,
          offers: { "@type": "Offer", price: app.pricing_type === "konsultasi" ? "0" : String(app.price || 0), priceCurrency: "IDR" }
        };
        if (ld) ld.textContent = JSON.stringify(data);
      }
      main.querySelectorAll("[data-shot]").forEach(function (img) {
        img.addEventListener("click", function () { openLightbox(img.src, img.alt); });
      });
      /* Unduhan demo (hanya tampil bila admin mengizinkan) — file dibuat
         sebagai Blob dari konten demo, jadi tidak ada URL file publik */
      var dlBtn = document.getElementById("dl-demo");
      if (dlBtn) dlBtn.addEventListener("click", function () {
        DB.getDemoByApp(app.id, true).then(function (d) {
          if (!d || !d.content) { UI.toast("warning", "Demo tidak tersedia", "File demo belum terpasang."); return; }
          demoTools.triggerDownload(d.content, d.file_name || "index.html");
          UI.toast("success", "Unduhan dimulai", d.file_name || "index.html");
        }).catch(function (e) {
          UI.toast("error", "Gagal mengunduh demo", String(e.message || e));
        });
      });
      UI.initReveal();
    }).catch(function (e) {
      /* Pesan teknis database (mis. "invalid input syntax for type uuid")
         tidak boleh tampil mentah ke pengunjung — samakan dengan alasan
         paling umum: aplikasi tidak ditemukan. */
      var raw = String((e && e.message) || e || "");
      console.error(e);
      if (/uuid|invalid input syntax/i.test(raw)) {
        main.innerHTML = UI.emptyStateHTML("fa-file-circle-question", "Aplikasi tidak ditemukan",
          "Aplikasi yang Anda cari tidak tersedia atau sudah dipindahkan.", '<a class="btn btn--primary" href="katalog.html">Lihat Semua Aplikasi</a>');
        return;
      }
      main.innerHTML = UI.emptyStateHTML("fa-triangle-exclamation", "Gagal memuat aplikasi", raw, '<a class="btn btn--primary" href="katalog.html">Kembali ke Katalog</a>');
    });
  }
  function openLightbox(src, alt) {
    var ov = document.createElement("div");
    ov.className = "modal-overlay is-open";
    ov.innerHTML = '<div style="max-width:900px;width:100%"><img src="' + src + '" alt="' + alt + '" style="width:100%;border-radius:18px"></div>';
    ov.addEventListener("click", function () { ov.remove(); });
    document.body.appendChild(ov);
  }

  APND.pages.detail = initDetail;
})();

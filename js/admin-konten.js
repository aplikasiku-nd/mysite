/* ============================================================
   APLIKASIKU.ND — js/admin-konten.js (v1.12)
   Seksi Manajemen Konten (hero, CTA, testimoni + MODERASI kiriman
   publik v1.12, FAQ) dan Artikel / Blog (CRUD post + UNDUH
   sitemap.xml & feed.xml dari data nyata, v1.12).
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.admin || !APND.ui) return;
  var AD = APND.admin, h = AD.h;
  var UI = APND.ui;
  var DB = window.DB;
  var H = window.__helpers;
  var state = AD.state;
  var esc = UI.esc;

  /* =================== KONTEN =================== */
  function renderKonten() {
    var el = document.getElementById("sec-konten");
    el.innerHTML =
      h.panel("Hero Halaman Beranda", "", '<div class="a-panel__body"><div class="form-grid">' +
        h.field("Headline Utama", h.inp("k-hero", state.hero_headline, "text"), true) +
        h.field("Sub-headline", h.ta("k-hero-sub", state.hero_subheadline, 2), true) +
        '<div class="form-actions"><button class="btn btn--primary" id="k-hero-save"><i class="fa-solid fa-floppy-disk"></i> Simpan Hero</button></div></div></div>') +
      h.panel("Call to Action Beranda", "", '<div class="a-panel__body"><div class="form-grid">' +
        h.field("Headline CTA", h.inp("k-cta", state.cta_headline, "text"), true) +
        h.field("Deskripsi CTA", h.ta("k-cta-desc", state.cta_description, 2), true) +
        '<div class="form-actions"><button class="btn btn--primary" id="k-cta-save"><i class="fa-solid fa-floppy-disk"></i> Simpan CTA</button></div></div></div>') +
      h.panel("Testimoni Pelanggan", '<button class="btn btn--primary btn--sm" id="t-add"><i class="fa-solid fa-plus"></i> Tambah Testimoni</button>', '<div class="table-wrap" id="t-table"></div>') +
      h.panel("FAQ (Tanya Jawab)", '<button class="btn btn--primary btn--sm" id="q-add"><i class="fa-solid fa-plus"></i> Tambah FAQ</button>', '<div class="table-wrap" id="q-table"></div>');

    document.getElementById("k-hero-save").addEventListener("click", function () {
      var btn = this; btn.dataset.label = btn.innerHTML; h.setBusy(btn, true, "Menyimpan...");
      DB.saveSettings({ hero_headline: val("k-hero"), hero_subheadline: val("k-hero-sub") }).then(function () {
        h.setBusy(btn, false); UI.toast("success", "Hero tersimpan", "Perubahan tampil di halaman beranda.");
      }).catch(function (e) { h.errToast(e); h.setBusy(btn, false); });
    });
    document.getElementById("k-cta-save").addEventListener("click", function () {
      var btn = this; btn.dataset.label = btn.innerHTML; h.setBusy(btn, true, "Menyimpan...");
      DB.saveSettings({ cta_headline: val("k-cta"), cta_description: val("k-cta-desc") }).then(function () {
        h.setBusy(btn, false); UI.toast("success", "CTA tersimpan");
      }).catch(function (e) { h.errToast(e); h.setBusy(btn, false); });
    });
    function val(id) { return document.getElementById(id).value; }

    loadTesti(); loadFaq();
    document.getElementById("t-add").addEventListener("click", function () { testiModal(null); });
    document.getElementById("q-add").addEventListener("click", function () { faqModal(null); });

    function loadTesti() {
      DB.getTestimonials(false).then(function (list) {
        document.getElementById("t-table").innerHTML = '<table class="table"><thead><tr><th>Nama</th><th>Lembaga</th><th>Isi</th><th>Rating</th><th>Moderasi</th><th>Aktif</th><th style="width:130px">Aksi</th></tr></thead><tbody>' +
          list.map(function (t) {
            var pending = t.approved === false;
            return "<tr><td class='t-strong'>" + esc(t.customer_name) + "</td><td>" + esc(t.organization || "-") + "</td>" +
              '<td style="max-width:260px">' + esc((t.content || "").slice(0, 80)) + ((t.content || "").length > 80 ? "..." : "") + "</td>" +
              "<td>" + (t.rating || 5) + " ★</td>" +
              '<td>' + (pending
                ? '<span class="badge badge--pending" title="Kiriman publik — belum disetujui"><i class="fa-solid fa-hourglass-half"></i> Menunggu</span>'
                : '<span class="badge badge--approved"><i class="fa-solid fa-check"></i> Disetujui</span>') + "</td>" +
              '<td><label class="switch"><input type="checkbox" data-ta="' + t.id + '"' + (t.is_active ? " checked" : "") + "><i></i></label></td>" +
              '<td><div class="t-actions">' +
                (pending ? '<button class="icon-btn" data-tap="' + t.id + '" title="Setujui &amp; tampilkan"><i class="fa-solid fa-check" style="color:var(--green)"></i></button>' : "") +
                '<button class="icon-btn" data-te="' + t.id + '"><i class="fa-solid fa-pen"></i></button>' +
                '<button class="icon-btn icon-btn--danger" data-td="' + t.id + '"><i class="fa-solid fa-trash"></i></button></div></td></tr>';
          }).join("") + "</tbody></table>" +
          (list.some(function (t) { return t.approved === false; })
            ? '<div class="a-note"><i class="fa-solid fa-hourglass-half"></i><div><b>Kiriman publik menunggu moderasi.</b> Testimoni dari formulir halaman Kontak masuk dengan status "Menunggu" — klik ikon centang untuk menyetujui, baru tampil di website.</div></div>' : "") +
          (!list.length ? '<div class="a-empty"><i class="fa-solid fa-quote-left"></i>Belum ada testimoni</div>' : "");
        el.querySelectorAll("[data-ta]").forEach(function (cb) {
          cb.addEventListener("change", function () {
            DB.upsertTestimonial({ id: cb.dataset.ta, is_active: cb.checked }).catch(h.errToast);
          });
        });
        el.querySelectorAll("[data-tap]").forEach(function (b) {
          b.addEventListener("click", function () {
            DB.upsertTestimonial({ id: b.dataset.tap, approved: true }).then(function () {
              UI.toast("success", "Testimoni disetujui", "Kini tampil di halaman beranda.");
              loadTesti();
            }).catch(h.errToast);
          });
        });
        el.querySelectorAll("[data-te]").forEach(function (b) { b.addEventListener("click", function () { testiModal(list.find(function (t) { return t.id === b.dataset.te; })); }); });
        el.querySelectorAll("[data-td]").forEach(function (b) {
          b.addEventListener("click", function () {
            if (!AD.guardDelete("testimoni")) return;
            UI.confirmModal({ title: "Hapus testimoni?", message: "Data akan dihapus permanen.", yesLabel: "Hapus", danger: true }).then(function (ok) {
              if (ok) DB.deleteTestimonial(b.dataset.td).then(function () { UI.toast("success", "Testimoni dihapus"); loadTesti(); }).catch(h.errToast);
            });
          });
        });
      }).catch(h.errToast);
    }
    function testiModal(t) {
      h.openFormModal({
        title: t ? "Edit Testimoni" : "Tambah Testimoni",
        body: h.field("Nama Pelanggan *", h.inp("t-name", t && t.customer_name, "text", "cth: Ahmad Fauzi", true)) +
          h.field("Lembaga / Organisasi", h.inp("t-org", t && t.organization, "text", "cth: SMK Nusantara")) +
          h.field("Isi Testimoni *", h.ta("t-content", t && t.content, 4), true) +
          h.field("Rating (1-5)", h.inp("t-rating", t ? t.rating : 5, "number", "5")) +
          h.field("Aktif ditampilkan", '<label class="switch"><input type="checkbox" id="t-active"' + (!t || t.is_active ? " checked" : "") + "><i></i></label>"),
        onSave: function (form, done) {
          var name = form.querySelector("#t-name").value.trim();
          var content = form.querySelector("#t-content").value.trim();
          if (!name || !content) { UI.toast("error", "Lengkapi nama dan isi testimoni"); return done(false); }
          DB.upsertTestimonial({
            id: t ? t.id : null, customer_name: name, organization: form.querySelector("#t-org").value.trim(),
            content: content, rating: Math.min(5, Math.max(1, Number(form.querySelector("#t-rating").value) || 5)),
            is_active: form.querySelector("#t-active").checked
          }).then(function () { UI.toast("success", "Testimoni tersimpan"); done(); loadTesti(); })
            .catch(function (e) { h.errToast(e); done(false); });
        }
      });
    }
    function loadFaq() {
      DB.getFaqs(false).then(function (list) {
        document.getElementById("q-table").innerHTML = '<table class="table"><thead><tr><th>Pertanyaan</th><th>Jawaban</th><th>Aktif</th><th style="width:130px">Aksi</th></tr></thead><tbody>' +
          list.map(function (f) {
            return "<tr><td class='t-strong' style='max-width:240px'>" + esc(f.question) + "</td><td style='max-width:280px'>" + esc((f.answer || "").slice(0, 90)) + ((f.answer || "").length > 90 ? "..." : "") + "</td>" +
              '<td><label class="switch"><input type="checkbox" data-qa="' + f.id + '"' + (f.is_active ? " checked" : "") + "><i></i></label></td>" +
              '<td><div class="t-actions"><button class="icon-btn" data-qe="' + f.id + '"><i class="fa-solid fa-pen"></i></button><button class="icon-btn icon-btn--danger" data-qd="' + f.id + '"><i class="fa-solid fa-trash"></i></button></div></td></tr>';
          }).join("") + "</tbody></table>" + (!list.length ? '<div class="a-empty"><i class="fa-solid fa-circle-question"></i>Belum ada FAQ</div>' : "");
        el.querySelectorAll("[data-qa]").forEach(function (cb) { cb.addEventListener("change", function () { DB.upsertFaq({ id: cb.dataset.qa, is_active: cb.checked }).catch(h.errToast); }); });
        el.querySelectorAll("[data-qe]").forEach(function (b) { b.addEventListener("click", function () { faqModal(list.find(function (f) { return f.id === b.dataset.qe; })); }); });
        el.querySelectorAll("[data-qd]").forEach(function (b) {
          b.addEventListener("click", function () {
            if (!AD.guardDelete("FAQ")) return;
            UI.confirmModal({ title: "Hapus FAQ?", message: "Data akan dihapus permanen.", yesLabel: "Hapus", danger: true }).then(function (ok) {
              if (ok) DB.deleteFaq(b.dataset.qd).then(function () { UI.toast("success", "FAQ dihapus"); loadFaq(); }).catch(h.errToast);
            });
          });
        });
      }).catch(h.errToast);
    }
    function faqModal(f) {
      h.openFormModal({
        title: f ? "Edit FAQ" : "Tambah FAQ",
        body: h.field("Pertanyaan *", h.inp("q-q", f && f.question, "text", "cth: Bagaimana cara meminta demo?", true)) +
          h.field("Jawaban *", h.ta("q-a", f && f.answer, 4), true) +
          h.field("Aktif ditampilkan", '<label class="switch"><input type="checkbox" id="q-active"' + (!f || f.is_active ? " checked" : "") + "><i></i></label>"),
        onSave: function (form, done) {
          var q = form.querySelector("#q-q").value.trim(), a = form.querySelector("#q-a").value.trim();
          if (!q || !a) { UI.toast("error", "Lengkapi pertanyaan dan jawaban"); return done(false); }
          DB.upsertFaq({ id: f ? f.id : null, question: q, answer: a, is_active: form.querySelector("#q-active").checked })
            .then(function () { UI.toast("success", "FAQ tersimpan"); done(); loadFaq(); })
            .catch(function (e) { h.errToast(e); done(false); });
        }
      });
    }
  }

  /* =================== BLOG =================== */
  function renderBlog() {
    var el = document.getElementById("sec-blog");
    el.innerHTML = h.panel("Artikel Edukasi", '<div class="a-toolbar">' +
        '<button type="button" class="btn btn--outline btn--sm" id="b-sitemap" title="Buat sitemap.xml dari katalog & artikel terkini"><i class="fa-solid fa-sitemap"></i> Unduh sitemap.xml</button>' +
        '<button type="button" class="btn btn--outline btn--sm" id="b-feed" title="Buat feed RSS dari artikel terbit"><i class="fa-solid fa-rss"></i> Unduh feed.xml</button>' +
        '<button class="btn btn--primary btn--sm" id="b-add"><i class="fa-solid fa-plus"></i> Tulis Artikel</button></div>', '<div class="table-wrap" id="b-table"></div>');
    document.getElementById("b-add").addEventListener("click", function () { postModal(null); });
    document.getElementById("b-sitemap").addEventListener("click", downloadSitemap);
    document.getElementById("b-feed").addEventListener("click", downloadFeed);
    DB.getPosts({}).then(function (posts) {
      document.getElementById("b-table").innerHTML = '<table class="table"><thead><tr><th>Judul</th><th>Slug</th><th>Tanggal</th><th>Status</th><th style="width:130px">Aksi</th></tr></thead><tbody>' +
        posts.map(function (p) {
          return "<tr><td class='t-strong' style='max-width:280px'>" + esc(p.title) + "</td><td><code>" + esc(p.slug) + "</code></td><td>" + UI.fmtDate(p.published_at || p.created_at) + "</td>" +
            '<td><span class="tag ' + (p.is_published ? "tag--deal" : "tag--tidak") + '">' + (p.is_published ? "Publik" : "Draft") + "</span></td>" +
            '<td><div class="t-actions"><button class="icon-btn" data-be="' + p.id + '"><i class="fa-solid fa-pen"></i></button><button class="icon-btn icon-btn--danger" data-bd="' + p.id + '"><i class="fa-solid fa-trash"></i></button></div></td></tr>';
        }).join("") + "</tbody></table>" + (!posts.length ? '<div class="a-empty"><i class="fa-solid fa-newspaper"></i>Belum ada artikel</div>' : "");
      el.querySelectorAll("[data-be]").forEach(function (b) { b.addEventListener("click", function () { postModal(posts.find(function (p) { return p.id === b.dataset.be; })); }); });
      el.querySelectorAll("[data-bd]").forEach(function (b) {
        b.addEventListener("click", function () {
          if (!AD.guardDelete("artikel")) return;
          UI.confirmModal({ title: "Hapus artikel?", message: "Artikel akan dihapus permanen.", yesLabel: "Hapus", danger: true }).then(function (ok) {
            if (ok) DB.deletePost(b.dataset.bd).then(function () { UI.toast("success", "Artikel dihapus"); renderBlog(); }).catch(h.errToast);
          });
        });
      });
    }).catch(h.errToast);

    /* ---------- v1.12: sitemap.xml & feed.xml dari data nyata ----------
       Situs statis (GitHub Pages/Vercel) tidak dapat membuat XML
       dinamis — tombol ini merakit berkas dari katalog & artikel
       TERKINI lalu mengunduhnya untuk diunggah ke root situs. */
    function baseURL() {
      return (state.site_url || window.APLIKASIKU_CONFIG.SITE_URL || "").replace(/\/$/, "");
    }
    function escXML(s) {
      return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    function downloadXML(fname, content, okMsg) {
      var blob = new Blob([content], { type: "application/xml;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = fname;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      UI.toast("success", "Berkas diunduh", okMsg);
    }
    function downloadSitemap() {
      var base = baseURL();
      if (!base) return UI.toast("warning", "Domain belum diisi", "Isi Domain Produksi pada Pengaturan Website > tab SEO terlebih dahulu, agar sitemap memakai URL final.");
      var today = new Date().toISOString().slice(0, 10);
      Promise.all([DB.getCategories(), DB.getApplications({ limit: 500 }), DB.getPosts({ publishedOnly: true })]).then(function (res) {
        var urls = ["", "katalog.html", "kategori.html", "layanan.html", "tentang.html", "kontak.html", "blog.html"]
          .map(function (p) {
            return "  <url><loc>" + escXML(base + "/" + p) + "</loc><lastmod>" + today + "</lastmod><priority>" + (p ? "0.8" : "1.0") + "</priority></url>";
          });
        (res[0] || []).forEach(function (c) { urls.push("  <url><loc>" + escXML(base + "/kategori.html?slug=" + encodeURIComponent(c.slug)) + "</loc><lastmod>" + today + "</lastmod><priority>0.7</priority></url>"); });
        (res[1].items || []).forEach(function (a) { urls.push("  <url><loc>" + escXML(base + "/detail.html?id=" + encodeURIComponent(a.slug)) + "</loc><lastmod>" + String(a.updated_at || a.created_at || today).slice(0, 10) + "</lastmod><priority>0.9</priority></url>"); });
        (res[2] || []).forEach(function (p) { urls.push("  <url><loc>" + escXML(base + "/blog.html?slug=" + encodeURIComponent(p.slug)) + "</loc><lastmod>" + String(p.published_at || p.created_at || today).slice(0, 10) + "</lastmod><priority>0.6</priority></url>"); });
        var xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join("\n") + "\n</urlset>";
        downloadXML("sitemap.xml", xml, (res[1].items || []).length + " aplikasi + " + (res[2] || []).length + " artikel tercantum. Unggah ke root situs (ganti berkas lama).");
      }).catch(h.errToast);
    }
    function downloadFeed() {
      var base = baseURL();
      DB.getPosts({ publishedOnly: true }).then(function (posts) {
        if (!(posts || []).length) return UI.toast("warning", "Belum ada artikel", "Terbitkan minimal satu artikel terlebih dahulu.");
        var site = escXML(state.site_name || "Aplikasiku.nd");
        var items = (posts || []).slice(0, 20).map(function (p) {
          return "    <item>\n      <title>" + escXML(p.title) + "</title>\n      <link>" + escXML(base + "/blog.html?slug=" + encodeURIComponent(p.slug)) + "</link>\n      <guid>" + escXML(base + "/blog.html?slug=" + encodeURIComponent(p.slug)) + "</guid>\n      <pubDate>" + new Date(p.published_at || p.created_at).toUTCString() + "</pubDate>\n      <description>" + escXML(p.excerpt || "") + "</description>\n    </item>";
        }).join("\n");
        var xml = '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>\n' +
          "    <title>" + site + " — Artikel</title>\n" +
          "    <link>" + escXML(base) + "</link>\n" +
          "    <description>Artikel edukasi digitalisasi dari " + site + "</description>\n" +
          "    <language>id</language>\n" + items + "\n  </channel></rss>";
        downloadXML("feed.xml", xml, (posts || []).length + " artikel tercantum dalam RSS. Unggah ke root situs.");
      }).catch(h.errToast);
    }

    function postModal(p) {
      h.openFormModal({
        title: p ? "Edit Artikel" : "Tulis Artikel",
        body: h.field("Judul *", h.inp("b-title", p && p.title, "text", "cth: 5 Tanda Administrasi Butuh Digitalisasi", true)) +
          h.field("Slug (otomatis jika kosong)", h.inp("b-slug", p && p.slug, "text", "otomatis-dari-judul")) +
          h.field("Ringkasan (excerpt)", h.ta("b-excerpt", p && p.excerpt, 2, "1-2 kalimat ringkasan"), true) +
          h.field("Cover URL (opsional)", h.inp("b-cover", p && p.cover_url, "text", "https://...")) +
          h.field("Konten * (pisahkan paragraf dengan baris kosong; baris berawalan '- ' menjadi daftar)", h.ta("b-content", p && p.content, 10), true) +
          h.field("Publikasikan", '<label class="switch"><input type="checkbox" id="b-pub"' + (!p || p.is_published ? " checked" : "") + "><i></i></label>"),
        onSave: function (form, done) {
          var title = form.querySelector("#b-title").value.trim();
          var content = form.querySelector("#b-content").value.trim();
          if (!title || !content) { UI.toast("error", "Judul dan konten wajib diisi"); return done(false); }
          var now = new Date().toISOString();
          DB.upsertPost({
            id: p ? p.id : null, title: title,
            slug: form.querySelector("#b-slug").value.trim() || H.slugify(title),
            excerpt: form.querySelector("#b-excerpt").value.trim(),
            cover_url: form.querySelector("#b-cover").value.trim(),
            content: content, is_published: form.querySelector("#b-pub").checked,
            published_at: p && p.published_at ? p.published_at : now
          }).then(function () { UI.toast("success", "Artikel tersimpan"); done(); renderBlog(); })
            .catch(function (e) { h.errToast(e); done(false); });
        }
      });
    }
  }

  AD.registerSection("konten", { title: "Manajemen Konten", icon: "fa-pen-to-square", render: renderKonten, order: 60 });
  AD.registerSection("blog", { title: "Artikel / Blog", icon: "fa-newspaper", render: renderBlog, order: 70 });
})();

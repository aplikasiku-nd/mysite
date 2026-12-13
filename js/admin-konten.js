/* ============================================================
   APLIKASIKU.ND — js/admin-konten.js (v1.5)
   Seksi Manajemen Konten (hero, CTA, testimoni, FAQ) dan
   Artikel / Blog (CRUD post).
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
        document.getElementById("t-table").innerHTML = '<table class="table"><thead><tr><th>Nama</th><th>Lembaga</th><th>Isi</th><th>Rating</th><th>Aktif</th><th style="width:110px">Aksi</th></tr></thead><tbody>' +
          list.map(function (t) {
            return "<tr><td class='t-strong'>" + esc(t.customer_name) + "</td><td>" + esc(t.organization || "-") + "</td>" +
              '<td style="max-width:280px">' + esc((t.content || "").slice(0, 80)) + ((t.content || "").length > 80 ? "..." : "") + "</td>" +
              "<td>" + (t.rating || 5) + " ★</td>" +
              '<td><label class="switch"><input type="checkbox" data-ta="' + t.id + '"' + (t.is_active ? " checked" : "") + "><i></i></label></td>" +
              '<td><div class="t-actions"><button class="icon-btn" data-te="' + t.id + '"><i class="fa-solid fa-pen"></i></button><button class="icon-btn icon-btn--danger" data-td="' + t.id + '"><i class="fa-solid fa-trash"></i></button></div></td></tr>';
          }).join("") + "</tbody></table>" + (!list.length ? '<div class="a-empty"><i class="fa-solid fa-quote-left"></i>Belum ada testimoni</div>' : "");
        el.querySelectorAll("[data-ta]").forEach(function (cb) {
          cb.addEventListener("change", function () {
            DB.upsertTestimonial({ id: cb.dataset.ta, is_active: cb.checked }).catch(h.errToast);
          });
        });
        el.querySelectorAll("[data-te]").forEach(function (b) { b.addEventListener("click", function () { testiModal(list.find(function (t) { return t.id === b.dataset.te; })); }); });
        el.querySelectorAll("[data-td]").forEach(function (b) {
          b.addEventListener("click", function () {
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
        document.getElementById("q-table").innerHTML = '<table class="table"><thead><tr><th>Pertanyaan</th><th>Jawaban</th><th>Aktif</th><th style="width:110px">Aksi</th></tr></thead><tbody>' +
          list.map(function (f) {
            return "<tr><td class='t-strong' style='max-width:240px'>" + esc(f.question) + "</td><td style='max-width:280px'>" + esc((f.answer || "").slice(0, 90)) + ((f.answer || "").length > 90 ? "..." : "") + "</td>" +
              '<td><label class="switch"><input type="checkbox" data-qa="' + f.id + '"' + (f.is_active ? " checked" : "") + "><i></i></label></td>" +
              '<td><div class="t-actions"><button class="icon-btn" data-qe="' + f.id + '"><i class="fa-solid fa-pen"></i></button><button class="icon-btn icon-btn--danger" data-qd="' + f.id + '"><i class="fa-solid fa-trash"></i></button></div></td></tr>';
          }).join("") + "</tbody></table>" + (!list.length ? '<div class="a-empty"><i class="fa-solid fa-circle-question"></i>Belum ada FAQ</div>' : "");
        el.querySelectorAll("[data-qa]").forEach(function (cb) { cb.addEventListener("change", function () { DB.upsertFaq({ id: cb.dataset.qa, is_active: cb.checked }).catch(h.errToast); }); });
        el.querySelectorAll("[data-qe]").forEach(function (b) { b.addEventListener("click", function () { faqModal(list.find(function (f) { return f.id === b.dataset.qe; })); }); });
        el.querySelectorAll("[data-qd]").forEach(function (b) {
          b.addEventListener("click", function () {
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
    el.innerHTML = h.panel("Artikel Edukasi", '<button class="btn btn--primary btn--sm" id="b-add"><i class="fa-solid fa-plus"></i> Tulis Artikel</button>', '<div class="table-wrap" id="b-table"></div>');
    document.getElementById("b-add").addEventListener("click", function () { postModal(null); });
    DB.getPosts({}).then(function (posts) {
      document.getElementById("b-table").innerHTML = '<table class="table"><thead><tr><th>Judul</th><th>Slug</th><th>Tanggal</th><th>Status</th><th style="width:110px">Aksi</th></tr></thead><tbody>' +
        posts.map(function (p) {
          return "<tr><td class='t-strong' style='max-width:280px'>" + esc(p.title) + "</td><td><code>" + esc(p.slug) + "</code></td><td>" + UI.fmtDate(p.published_at || p.created_at) + "</td>" +
            '<td><span class="tag ' + (p.is_published ? "tag--deal" : "tag--tidak") + '">' + (p.is_published ? "Publik" : "Draft") + "</span></td>" +
            '<td><div class="t-actions"><button class="icon-btn" data-be="' + p.id + '"><i class="fa-solid fa-pen"></i></button><button class="icon-btn icon-btn--danger" data-bd="' + p.id + '"><i class="fa-solid fa-trash"></i></button></div></td></tr>';
        }).join("") + "</tbody></table>" + (!posts.length ? '<div class="a-empty"><i class="fa-solid fa-newspaper"></i>Belum ada artikel</div>' : "");
      el.querySelectorAll("[data-be]").forEach(function (b) { b.addEventListener("click", function () { postModal(posts.find(function (p) { return p.id === b.dataset.be; })); }); });
      el.querySelectorAll("[data-bd]").forEach(function (b) {
        b.addEventListener("click", function () {
          UI.confirmModal({ title: "Hapus artikel?", message: "Artikel akan dihapus permanen.", yesLabel: "Hapus", danger: true }).then(function (ok) {
            if (ok) DB.deletePost(b.dataset.bd).then(function () { UI.toast("success", "Artikel dihapus"); renderBlog(); }).catch(h.errToast);
          });
        });
      });
    }).catch(h.errToast);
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

  AD.registerSection("konten", { title: "Manajemen Konten", icon: "fa-pen-to-square", render: renderKonten });
  AD.registerSection("blog", { title: "Artikel / Blog", icon: "fa-newspaper", render: renderBlog });
})();

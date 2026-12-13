/* ============================================================
   APLIKASIKU.ND — js/admin-dashboard.js (v1.6)
   Seksi Dashboard (statistik + aktivitas) dan Kategori (CRUD).
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.admin || !APND.ui) return;
  var AD = APND.admin, h = AD.h;
  var UI = APND.ui;
  var DB = window.DB;
  var H = window.__helpers;
  var esc = UI.esc;

  /* =================== DASHBOARD =================== */
  function renderDashboard() {
    var el = document.getElementById("sec-dashboard");
    el.innerHTML = '<div class="stat-tiles" id="d-tiles">' + tilesSkeleton(4) + "</div>" +
      '<div class="a-grid-2">' +
      '<div class="a-panel"><div class="a-panel__head"><h2>Aplikasi Terbaru</h2><a class="btn btn--outline btn--sm" href="#/aplikasi">Kelola</a></div><div class="table-wrap" id="d-apps"></div></div>' +
      '<div class="a-panel"><div class="a-panel__head"><h2>Prospek Terbaru</h2><a class="btn btn--outline btn--sm" href="#/prospek">Kelola</a></div><div class="a-panel__body" id="d-inq"></div></div>' +
      "</div>" +
      '<div class="a-panel"><div class="a-panel__head"><h2>Aktivitas Terbaru</h2></div><div class="a-panel__body"><ul class="a-activity" id="d-act"></ul></div></div>';
    Promise.all([DB.getApplications({ limit: 100 }), DB.getCategories(), DB.getInquiries()]).then(function (res) {
      var apps = res[0].items || res[0], cats = res[1], inq = res[2];
      var deal = inq.filter(function (i) { return i.status === "Deal"; }).length;
      document.getElementById("d-tiles").innerHTML =
        tile("fa-cubes", apps.length, "Total Aplikasi") +
        tile("fa-tags", cats.length, "Total Kategori", "orange") +
        tile("fa-user-tie", inq.length, "Permintaan Konsultasi", "purple") +
        tile("fa-handshake", deal, "Prospek Deal", "green");
      var amap = {}; cats.forEach(function (c) { amap[c.id] = c.name.split("(")[0].trim(); });
      document.getElementById("d-apps").innerHTML = '<table class="table"><thead><tr><th>Aplikasi</th><th>Kategori</th><th>Status</th><th>Dilihat</th></tr></thead><tbody>' +
        apps.slice(0, 5).map(function (a) {
          return "<tr><td>" + UI.imgTag(a.thumbnail_url, "thumb " + a.name, "t-thumb") + " <span class='t-strong'>" + esc(a.name) + "</span></td><td>" + esc(amap[a.category_id] || "-") + "</td><td>" + UI.badgeStatus(a.status) + "</td><td>" + (a.view_count || 0) + "</td></tr>";
        }).join("") + "</tbody></table>";
      document.getElementById("d-inq").innerHTML = inq.length ? inq.slice(0, 5).map(function (i) {
        return '<div style="padding:12px 0;border-bottom:1px dashed var(--border);display:flex;gap:12px;align-items:flex-start">' +
          '<div style="flex:1"><b class="t-strong" style="font-size:.9rem">' + esc(i.full_name) + "</b> — <span class='muted' style='font-size:.84rem'>" + esc(i.organization || "-") + "</span>" +
          '<div class="muted" style="font-size:.82rem">' + esc(i.application_name || i.inquiry_type || "-") + " · " + UI.fmtDate(i.created_at) + "</div></div>" +
          '<span class="tag tag--' + tagClass(i.status) + '">' + esc(i.status) + "</span></div>";
      }).join("") : emptyAdmin("Belum ada permintaan masuk", "fa-inbox");
      var acts = [];
      (inq.slice(0, 4)).forEach(function (i) { acts.push({ t: '<b>' + esc(i.full_name) + "</b> mengirim permintaan " + esc(i.application_name || ""), d: i.created_at }); });
      (apps.slice(0, 4)).forEach(function (a) { acts.push({ t: "Aplikasi <b>" + esc(a.name) + "</b> " + (a.updated_at && a.updated_at !== a.created_at ? "diperbarui" : "ditambahkan"), d: a.updated_at || a.created_at }); });
      acts.sort(function (x, y) { return new Date(y.d) - new Date(x.d); });
      document.getElementById("d-act").innerHTML = acts.slice(0, 6).map(function (a) {
        return '<li><span class="a-activity__dot"></span><span>' + a.t + "</span><time>" + UI.fmtDate(a.d, true) + "</time></li>";
      }).join("") || emptyAdmin("Belum ada aktivitas", "fa-clock");
    }).catch(h.errToast);

    function tile(icon, val, label, color) {
      return '<div class="stat-tile"><div class="stat-tile__icon' + (color ? " stat-tile__icon--" + color : "") + '"><i class="fa-solid ' + icon + '"></i></div><div><b>' + val.toLocaleString("id-ID") + "</b><span>" + label + "</span></div></div>";
    }
    function tilesSkeleton(n) {
      var o = ""; for (var i = 0; i < n; i++) o += '<div class="skeleton" style="height:94px"></div>'; return o;
    }
    function emptyAdmin(t, icon) { return '<div class="a-empty"><i class="fa-solid ' + icon + '"></i>' + esc(t) + "</div>"; }
    function tagClass(s) {
      return { "Baru": "baru", "Dihubungi": "dihubungi", "Negosiasi": "negosiasi", "Deal": "deal", "Tidak Lanjut": "tidak" }[s] || "baru";
    }
  }

  /* =================== KATEGORI =================== */
  function renderKategori() {
    var el = document.getElementById("sec-kategori");
    el.innerHTML = h.panel("Kategori Aplikasi", '<button class="btn btn--primary btn--sm" id="k-add"><i class="fa-solid fa-plus"></i> Tambah Kategori</button>',
      '<div class="table-wrap" id="k-table"></div>');
    document.getElementById("k-add").addEventListener("click", function () { kategoriModal(null); });
    loadKategori();
    function loadKategori() {
      DB.getCategories().then(function (cats) {
        document.getElementById("k-table").innerHTML = '<table class="table"><thead><tr><th>Nama Kategori</th><th>Slug</th><th>Icon</th><th>Jml Aplikasi</th><th style="width:120px">Aksi</th></tr></thead><tbody>' +
          cats.map(function (c) {
            return "<tr><td class='t-strong'>" + esc(c.name) + "</td><td><code>" + esc(c.slug) + "</code></td><td><i class='" + esc(c.icon || "fa-solid fa-tag") + "'></i></td><td>" + (c.app_count || 0) + "</td>" +
              '<td><div class="t-actions"><button class="icon-btn" data-edit="' + c.id + '" title="Edit"><i class="fa-solid fa-pen"></i></button>' +
              '<button class="icon-btn icon-btn--danger" data-del="' + c.id + '" title="Hapus"><i class="fa-solid fa-trash"></i></button></div></td></tr>';
          }).join("") + "</tbody></table>" +
          (!cats.length ? '<div class="a-empty"><i class="fa-solid fa-tags"></i>Belum ada kategori</div>' : "");
        el.querySelectorAll("[data-edit]").forEach(function (b) {
          b.addEventListener("click", function () { kategoriModal(cats.find(function (c) { return c.id === b.dataset.edit; })); });
        });
        el.querySelectorAll("[data-del]").forEach(function (b) {
          b.addEventListener("click", function () {
            var c = cats.find(function (x) { return x.id === b.dataset.del; });
            if ((c.app_count || 0) > 0) return UI.toast("warning", "Tidak dapat dihapus", "Kategori masih memiliki " + c.app_count + " aplikasi. Pindahkan atau hapus aplikasinya dahulu.");
            UI.confirmModal({ title: "Hapus kategori?", message: 'Kategori "' + c.name + '" akan dihapus permanen.', yesLabel: "Hapus", danger: true }).then(function (ok) {
              if (!ok) return;
              DB.deleteCategory(c.id).then(function () { UI.toast("success", "Kategori dihapus", c.name); loadKategori(); }).catch(h.errToast);
            });
          });
        });
      }).catch(h.errToast);
    }
    function kategoriModal(cat) {
      h.openFormModal({
        title: cat ? "Edit Kategori" : "Tambah Kategori",
        body: h.field('Nama Kategori *', h.inp("c-name", cat && cat.name, "text", "cth: Sistem Kesehatan", true)) +
          h.field('Deskripsi', h.ta("c-desc", cat && cat.description, 2, "Deskripsi singkat kategori")) +
          h.field('Icon Font Awesome', h.inp("c-icon", cat ? cat.icon : "fa-solid fa-layer-group", "text", "fa-solid fa-heart-pulse"), false, "Gunakan class FA6 gratis, cth: fa-solid fa-store"),
        onMount: function (form) {
          var prev = document.createElement("div");
          prev.className = "field--full"; prev.style.cssText = "font-size:1.4rem;color:var(--blue)";
          form.appendChild(prev);
          var ic = form.querySelector("#c-icon");
          var upd = function () { prev.innerHTML = '<i class="' + esc(ic.value || "fa-solid fa-layer-group") + '"></i>'; };
          ic.addEventListener("input", upd); upd();
        },
        onSave: function (form, done) {
          var name = form.querySelector("#c-name").value.trim();
          if (!name) return UI.toast("error", "Nama wajib diisi");
          var row = {
            id: cat ? cat.id : null, name: name,
            slug: cat ? cat.slug : H.slugify(name),
            description: form.querySelector("#c-desc").value.trim(),
            icon: form.querySelector("#c-icon").value.trim() || "fa-solid fa-layer-group"
          };
          DB.upsertCategory(row).then(function () {
            UI.toast("success", cat ? "Kategori diperbarui" : "Kategori ditambahkan", name);
            done(); loadKategori();
          }).catch(function (e) { h.errToast(e); done(false); });
        }
      });
    }
  }

  AD.registerSection("dashboard", { title: "Dashboard Utama", icon: "fa-gauge-high", render: renderDashboard });
  AD.registerSection("kategori", { title: "Manajemen Kategori", icon: "fa-tags", render: renderKategori });
})();

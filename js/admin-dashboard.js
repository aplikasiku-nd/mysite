/* ============================================================
   APLIKASIKU.ND — js/admin-dashboard.js (v1.11)
   Seksi Dashboard: kartu statistik + GRAFIK REALTIME + panel
   NOTIFIKASI TERBARU (v1.10) + aktivitas; Seksi Kategori (CRUD
   + v1.11: modal "Lihat Aplikasi" per kategori).

   Grafik (js/charts.js — SVG murni, tanpa pustaka eksternal):
     1. Prospek per Bulan (6 bulan terakhir)  — batang vertikal
     2. Komposisi Status Prospek              — donat + legenda
     3. Aplikasi per Kategori                 — batang horizontal
     4. Aplikasi Terpopuler (dilihat)         — batang horizontal

   Data "sesuai realtimenya" (v1.9):
     - Mode Supabase : berlangganan postgres_changes (Realtime) via
       DB.subscribeRealtime — setiap INSERT/UPDATE/DELETE pada tabel
       inquiries/applications/categories langsung menyegarkan grafik.
     - Semua mode    : jaring pengaman polling tiap 60 detik + tombol
       "Muat Ulang" manual + penanda waktu "Diperbarui HH:MM:SS".
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.admin || !APND.ui) return;
  var AD = APND.admin, h = AD.h;
  var UI = APND.ui;
  var DB = window.DB;
  var H = window.__helpers;
  var CH = APND.charts;
  var esc = UI.esc;

  /* Keadaan langganan realtime / polling — dibersihkan tiap render */
  var DASH = { ch: null, timer: null };
  var POLL_MS = 60000;

  /* Warna status prospek — konsisten dengan tag CSS */
  var STATUS_COLORS = {
    "Baru": "#1E6FFF",
    "Dihubungi": "#F59E0B",
    "Negosiasi": "#8B5CF6",
    "Deal": "#10B981",
    "Tidak Lanjut": "#94A3B8"
  };

  function cleanup() {
    if (DASH.timer) { clearInterval(DASH.timer); DASH.timer = null; }
    if (DASH.ch) { DB.unsubscribeRealtime(DASH.ch); DASH.ch = null; }
  }

  /* =================== DASHBOARD =================== */
  function renderDashboard() {
    cleanup();
    var el = document.getElementById("sec-dashboard");
    el.innerHTML =
      '<div class="stat-tiles" id="d-tiles">' + tilesSkeleton(4) + "</div>" +
      '<div class="a-panel">' +
        '<div class="a-panel__head"><h2>Grafik Statistik</h2>' +
          '<div class="d-livebar">' +
            '<span class="d-live d-live--poll" id="d-live"><span class="d-live__dot"></span><span id="d-live-text">Menyiapkan…</span></span>' +
            '<span class="muted" id="d-updated"></span>' +
            '<button class="btn btn--outline btn--sm" id="d-refresh" title="Muat ulang statistik sekarang"><i class="fa-solid fa-rotate"></i> Muat Ulang</button>' +
          "</div></div>" +
        '<div class="a-panel__body"><div class="d-chart-grid">' +
          chartBox("c-month", "Prospek per Bulan", "6 bulan terakhir") +
          chartBox("c-status", "Status Prospek", "komposisi saat ini") +
          chartBox("c-cats", "Aplikasi per Kategori", "jumlah aplikasi terdaftar") +
          chartBox("c-popular", "Aplikasi Terpopuler", "berdasarkan jumlah dilihat") +
        "</div></div>" +
      "</div>" +
      '<div class="a-grid-2">' +
        '<div class="a-panel"><div class="a-panel__head"><h2>Aplikasi Terbaru</h2><a class="btn btn--outline btn--sm" href="#/aplikasi">Kelola</a></div><div class="table-wrap" id="d-apps"></div></div>' +
        '<div class="a-panel"><div class="a-panel__head"><h2>Prospek Terbaru</h2><a class="btn btn--outline btn--sm" href="#/prospek">Kelola</a></div><div class="a-panel__body" id="d-inq"></div></div>' +
      "</div>" +
      '<div class="a-grid-2">' +
        '<div class="a-panel"><div class="a-panel__head"><h2>Notifikasi Terbaru</h2><button class="btn btn--outline btn--sm" id="d-notif-open" title="Buka pusat notifikasi"><i class="fa-solid fa-bell"></i> Lihat Semua</button></div><div class="a-panel__body"><ul class="a-notif__rows" id="d-notif-list"></ul></div></div>' +
        '<div class="a-panel"><div class="a-panel__head"><h2>Aktivitas Terbaru</h2></div><div class="a-panel__body"><ul class="a-activity" id="d-act"></ul></div></div>' +
      "</div>";

    document.getElementById("d-refresh").addEventListener("click", function () {
      setLive("poll", "Memuat ulang…");
      loadAndPaint();
    });

    /* v1.10: tombol "Lihat Semua" membuka pusat notifikasi (lonceng) */
    document.getElementById("d-notif-open").addEventListener("click", function () {
      if (APND.admin.notifikasi && APND.admin.notifikasi.openCenter) APND.admin.notifikasi.openCenter();
    });

    loadAndPaint();
    setupLive();

    /* v1.10: isi panel "Notifikasi Terbaru" dari modul notifikasi */
    if (APND.admin.notifikasi && APND.admin.notifikasi.renderPanel) {
      APND.admin.notifikasi.renderPanel(document.getElementById("d-notif-list"));
    }

    function chartBox(id, title, sub) {
      return '<div class="d-chart"><div class="d-chart__title">' + title + '<span>' + sub + "</span></div>" +
        '<div class="d-chart__body" id="' + id + '"><div class="skeleton" style="height:170px"></div></div></div>';
    }
    function tilesSkeleton(n) {
      var o = ""; for (var i = 0; i < n; i++) o += '<div class="skeleton" style="height:94px"></div>'; return o;
    }
  }

  /* ---------- sumber data: selalu FRESH dari database ---------- */
  function loadAndPaint() {
    Promise.all([DB.getApplications({ limit: 500 }), DB.getCategories(), DB.getInquiries()])
      .then(function (res) { paint(res[0].items || res[0], res[1], res[2]); })
      .catch(function (e) {
        setLive("err", "Gagal memuat");
        h.errToast(e);
      });
  }

  /* ---------- langganan realtime + jaring pengaman polling ---------- */
  function setupLive() {
    /* polling 60 dtk SELALU dipasang bila realtime belum pasti aktif;
       bila SUBSCRIBED, polling dimatikan untuk hemat jaringan */
    setPoll(true);
    DASH.ch = DB.subscribeRealtime(
      ["inquiries", "applications", "categories", "testimonials", "faqs", "posts"],
      function (table) {
        setLive("live", "Realtime aktif");
        loadAndPaint();
      },
      function (status) {
        if (status === "SUBSCRIBED") { setLive("live", "Realtime aktif"); setPoll(false); }
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setLive("poll", "Auto-refresh 60 dtk");
          setPoll(true);
        }
      }
    );
    if (!DASH.ch) setLive("poll", "Auto-refresh 60 dtk"); /* Mode Demo / realtime tak tersedia */

    function setPoll(on) {
      if (DASH.timer) { clearInterval(DASH.timer); DASH.timer = null; }
      if (on) DASH.timer = setInterval(loadAndPaint, POLL_MS);
    }
  }

  function setLive(kind, text) {
    var el = document.getElementById("d-live");
    var txt = document.getElementById("d-live-text");
    if (!el || !txt) return;
    el.classList.remove("d-live--live", "d-live--poll", "d-live--err");
    el.classList.add(kind === "live" ? "d-live--live" : kind === "err" ? "d-live--err" : "d-live--poll");
    txt.textContent = text;
  }

  /* ---------- render seluruh bagian dashboard ---------- */
  function paint(apps, cats, inq) {
    if (!document.getElementById("d-tiles")) return; /* pengguna pindah seksi */

    var deal = inq.filter(function (i) { return i.status === "Deal"; }).length;
    document.getElementById("d-tiles").innerHTML =
      tile("fa-cubes", apps.length, "Total Aplikasi") +
      tile("fa-tags", cats.length, "Total Kategori", "orange") +
      tile("fa-user-tie", inq.length, "Permintaan Konsultasi", "purple") +
      tile("fa-handshake", deal, "Prospek Deal", "green");

    /* --- 1. Prospek per bulan (6 bulan terakhir) --- */
    var BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    var now = new Date();
    var months = [], mKeys = {};
    for (var m = 5; m >= 0; m--) {
      var d = new Date(now.getFullYear(), now.getMonth() - m, 1);
      var key = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2);
      mKeys[key] = months.length;
      months.push({ label: BULAN[d.getMonth()], n: 0 });
    }
    inq.forEach(function (i) {
      var k = String(i.created_at || "").slice(0, 7);
      if (k in mKeys) months[mKeys[k]].n++;
    });
    document.getElementById("c-month").innerHTML = CH.bar({
      labels: months.map(function (x) { return x.label; }),
      values: months.map(function (x) { return x.n; }),
      color: "#1E6FFF"
    });

    /* --- 2. Komposisi status prospek (donat) --- */
    var segs = Object.keys(STATUS_COLORS).map(function (s) {
      return { label: s, value: inq.filter(function (i) { return i.status === s; }).length, color: STATUS_COLORS[s] };
    });
    document.getElementById("c-status").innerHTML = CH.donut({ segments: segs, centerLabel: "PROSPEK" });

    /* --- 3. Aplikasi per kategori (batang horizontal) --- */
    var catSorted = cats.slice().sort(function (a, b) { return (b.app_count || 0) - (a.app_count || 0); }).slice(0, 6);
    document.getElementById("c-cats").innerHTML = CH.hbar({
      labels: catSorted.map(function (c) { return c.name.split("(")[0].trim(); }),
      values: catSorted.map(function (c) { return c.app_count || 0; }),
      color: "#0D9488"
    });

    /* --- 4. Aplikasi terpopuler (batang horizontal, 5 teratas) --- */
    var pop = apps.slice().sort(function (a, b) { return (b.view_count || 0) - (a.view_count || 0); }).slice(0, 5)
      .filter(function (a) { return (a.view_count || 0) > 0; });
    document.getElementById("c-popular").innerHTML = pop.length ? CH.hbar({
      labels: pop.map(function (a) { return a.name; }),
      values: pop.map(function (a) { return a.view_count || 0; }),
      color: "#6366F1"
    }) : CH.hbar({ labels: [], values: [] });

    /* --- waktu pembaruan --- */
    var up = document.getElementById("d-updated");
    if (up) up.textContent = "Diperbarui " + new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

    /* --- tabel aplikasi terbaru --- */
    var amap = {}; cats.forEach(function (c) { amap[c.id] = c.name.split("(")[0].trim(); });
    document.getElementById("d-apps").innerHTML = '<table class="table"><thead><tr><th>Aplikasi</th><th>Kategori</th><th>Status</th><th>Dilihat</th></tr></thead><tbody>' +
      apps.slice(0, 5).map(function (a) {
        return "<tr><td>" + UI.imgTag(a.thumbnail_url, "thumb " + a.name, "t-thumb") + " <span class='t-strong'>" + esc(a.name) + "</span></td><td>" + esc(amap[a.category_id] || "-") + "</td><td>" + UI.badgeStatus(a.status) + "</td><td>" + (a.view_count || 0) + "</td></tr>";
      }).join("") + "</tbody></table>";

    /* --- prospek terbaru --- */
    document.getElementById("d-inq").innerHTML = inq.length ? inq.slice(0, 5).map(function (i) {
      return '<div style="padding:12px 0;border-bottom:1px dashed var(--border);display:flex;gap:12px;align-items:flex-start">' +
        '<div style="flex:1"><b class="t-strong" style="font-size:.9rem">' + esc(i.full_name) + "</b> — <span class='muted' style='font-size:.84rem'>" + esc(i.organization || "-") + "</span>" +
        '<div class="muted" style="font-size:.82rem">' + esc(i.application_name || i.inquiry_type || "-") + " · " + UI.fmtDate(i.created_at) + "</div></div>" +
        '<span class="tag tag--' + tagClass(i.status) + '">' + esc(i.status) + "</span></div>";
    }).join("") : emptyAdmin("Belum ada permintaan masuk", "fa-inbox");

    /* --- aktivitas gabungan --- */
    var acts = [];
    (inq.slice(0, 4)).forEach(function (i) { acts.push({ t: "<b>" + esc(i.full_name) + "</b> mengirim permintaan " + esc(i.application_name || ""), d: i.created_at }); });
    (apps.slice(0, 4)).forEach(function (a) { acts.push({ t: "Aplikasi <b>" + esc(a.name) + "</b> " + (a.updated_at && a.updated_at !== a.created_at ? "diperbarui" : "ditambahkan"), d: a.updated_at || a.created_at }); });
    acts.sort(function (x, y) { return new Date(y.d) - new Date(x.d); });
    document.getElementById("d-act").innerHTML = acts.slice(0, 6).map(function (a) {
      return '<li><span class="a-activity__dot"></span><span>' + a.t + "</span><time>" + UI.fmtDate(a.d, true) + "</time></li>";
    }).join("") || emptyAdmin("Belum ada aktivitas", "fa-clock");

    function tile(icon, val, label, color) {
      return '<div class="stat-tile"><div class="stat-tile__icon' + (color ? " stat-tile__icon--" + color : "") + '"><i class="fa-solid ' + icon + '"></i></div><div><b>' + val.toLocaleString("id-ID") + "</b><span>" + label + "</span></div></div>";
    }
    function emptyAdmin(t, icon) { return '<div class="a-empty"><i class="fa-solid ' + icon + '"></i>' + esc(t) + "</div>"; }
    function tagClass(s) {
      return { "Baru": "baru", "Dihubungi": "dihubungi", "Negosiasi": "negosiasi", "Deal": "deal", "Tidak Lanjut": "tidak" }[s] || "baru";
    }
  }

  /* =================== KATEGORI ===================
     v1.11: selain CRUD, setiap baris kategori punya TAMPILAN
     "Lihat Aplikasi" — modal daftar aplikasi yang benar-benar
     ada di kategori tersebut (nama, status, harga, jumlah
     dilihat). Jumlah pada kolom "Jml Aplikasi" juga bisa
     diklik. Data aplikasi dimuat sekali bersama kategori. */
  function renderKategori() {
    var el = document.getElementById("sec-kategori");
    el.innerHTML = h.panel("Kategori Aplikasi", '<button class="btn btn--primary btn--sm" id="k-add"><i class="fa-solid fa-plus"></i> Tambah Kategori</button>',
      '<div class="table-wrap" id="k-table"></div>');
    document.getElementById("k-add").addEventListener("click", function () { kategoriModal(null); });
    loadKategori();
    function loadKategori() {
      Promise.all([DB.getCategories(), DB.getApplications({ limit: 500 })])
        .then(function (res) {
          var cats = res[0];
          var apps = res[1].items || res[1];
          document.getElementById("k-table").innerHTML = '<table class="table"><thead><tr><th>Nama Kategori</th><th>Slug</th><th>Icon</th><th>Jml Aplikasi</th><th style="width:150px">Aksi</th></tr></thead><tbody>' +
            cats.map(function (c) {
              var n = c.app_count || 0;
              return "<tr><td class='t-strong'>" + esc(c.name) + "</td><td><code>" + esc(c.slug) + "</code></td><td><i class='" + esc(c.icon || "fa-solid fa-tag") + "'></i></td>" +
                "<td>" + (n > 0
                  ? '<button type="button" class="a-count-btn" data-view="' + c.id + '" title="Lihat aplikasi dalam kategori ini">' + n + ' <i class="fa-solid fa-eye"></i></button>'
                  : '<span class="muted">0</span>') + "</td>" +
                '<td><div class="t-actions"><button class="icon-btn" data-view="' + c.id + '" title="Lihat aplikasi"><i class="fa-solid fa-eye"></i></button>' +
                '<button class="icon-btn" data-edit="' + c.id + '" title="Edit"><i class="fa-solid fa-pen"></i></button>' +
                '<button class="icon-btn icon-btn--danger" data-del="' + c.id + '" title="Hapus"><i class="fa-solid fa-trash"></i></button></div></td></tr>';
            }).join("") + "</tbody></table>" +
            (!cats.length ? '<div class="a-empty"><i class="fa-solid fa-tags"></i>Belum ada kategori</div>' : "");
          el.querySelectorAll("[data-view]").forEach(function (b) {
            b.addEventListener("click", function () {
              var c = cats.find(function (x) { return x.id === b.dataset.view; });
              if (c) appsModal(c, apps.filter(function (a) { return a.category_id === c.id; }));
            });
          });
          el.querySelectorAll("[data-edit]").forEach(function (b) {
            b.addEventListener("click", function () { kategoriModal(cats.find(function (c) { return c.id === b.dataset.edit; })); });
          });
          el.querySelectorAll("[data-del]").forEach(function (b) {
            b.addEventListener("click", function () {
              if (!AD.guardDelete("kategori")) return;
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
    /* ---- v1.11: modal "Lihat Aplikasi" satu kategori (baca-saja) ---- */
    function appsModal(cat, list) {
      var ov = document.createElement("div");
      ov.className = "modal-overlay is-open";
      var rows = list.map(function (a, i) {
        var p = UI.priceInfo(a);
        return "<tr><td>" + (i + 1) + "</td><td>" + UI.imgTag(a.thumbnail_url, "thumb " + a.name, "t-thumb") +
          " <span class='t-strong'>" + esc(a.name) + "</span>" +
          (a.is_featured ? ' <span class="badge badge--demo" title="Aplikasi unggulan beranda"><i class="fa-solid fa-star"></i></span>' : "") +
          (a.has_demo ? ' <span class="badge badge--demo" title="Demo terpasang"><i class="fa-solid fa-flask"></i>Demo</span>' : "") + "</td>" +
          "<td>" + UI.badgeStatus(a.status) + "</td>" +
          "<td>" + p.main + "</td>" +
          "<td>" + (a.view_count || 0) + "</td></tr>";
      }).join("");
      ov.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-label="Aplikasi dalam kategori ' + esc(cat.name) + '">' +
        '<div class="modal__head"><h3><i class="' + esc(cat.icon || "fa-solid fa-tags") + '" style="color:var(--blue);margin-right:6px"></i> ' + esc(cat.name) + '</h3><button class="modal__close" aria-label="Tutup"><i class="fa-solid fa-xmark"></i></button></div>' +
        '<div class="modal__body">' +
          (cat.description ? '<p class="muted" style="margin:0 0 14px;font-size:.88rem">' + esc(cat.description) + "</p>" : "") +
          (list.length
            ? '<div class="table-wrap"><table class="table"><thead><tr><th style="width:34px">#</th><th>Aplikasi</th><th>Status</th><th>Harga</th><th>Dilihat</th></tr></thead><tbody>' + rows + "</tbody></table></div>"
            : '<div class="a-empty"><i class="fa-solid fa-cubes"></i>Belum ada aplikasi di kategori ini</div>') +
        "</div>" +
        '<div class="modal__foot"><span class="muted" style="margin-right:auto;font-size:.85rem">' +
          list.length + ' aplikasi terdaftar · <a href="#/aplikasi" data-kelola style="color:var(--blue);font-weight:600">kelola di Manajemen Aplikasi</a></span>' +
          '<button class="btn btn--outline" data-x>Tutup</button></div></div>';
      document.body.appendChild(ov);
      function close() { document.removeEventListener("keydown", onKey); ov.remove(); }
      function onKey(e) { if (e.key === "Escape") close(); }
      ov.querySelector(".modal__close").addEventListener("click", close);
      ov.querySelector("[data-x]").addEventListener("click", close);
      ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
      document.addEventListener("keydown", onKey);
      var kelola = ov.querySelector("[data-kelola]");
      if (kelola) kelola.addEventListener("click", close); /* hash #/aplikasi tetap berjalan */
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

  AD.registerSection("dashboard", { title: "Dashboard Utama", icon: "fa-gauge-high", render: renderDashboard, order: 10 });
  AD.registerSection("kategori", { title: "Manajemen Kategori", icon: "fa-tags", render: renderKategori, order: 40 });
})();

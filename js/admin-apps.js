/* ============================================================
   APLIKASIKU.ND — js/admin-apps.js (v1.9)
   Seksi Manajemen Aplikasi: tabel, pencarian, unggulan, CRUD,
   EKSPOR CSV (v1.9 — seluruh baris sesuai filter aktif).
   Perbaikan v1.5:
   - Tabrakan ID #f-demo (input URL vs checkbox "Data Contoh") —
     checkbox kini #f-demo-flag. Dulu querySelector("#f-demo").checked
     selalu undefined sehingga label "Contoh" bisa hilang saat edit.
   - Validasi lewat VALIDATOR TERPUSAT APND.admin.validators.validateApp
     (jalur tambah & edit berbagi aturan yang sama).
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.admin || !APND.ui) return;
  var AD = APND.admin, h = AD.h;
  var UI = APND.ui;
  var DB = window.DB;
  var H = window.__helpers;
  var MODE = window.APLIKASIKU_MODE || "demo";
  var PRICING = AD.constants.PRICING;
  var STATUS_APP = AD.constants.STATUS_APP;
  var esc = UI.esc;
  var APP_STATE = { search: "", cats: [], apps: [] };

  /* ---------- Ekspor CSV Aplikasi (v1.9) ----------
     Menyusun header + baris untuk seluruh aplikasi yang cocok dengan
     pencarian aktif (bukan hanya yang terlihat di layar). Dipisah
     sebagai fungsi murni agar dapat diuji Playwright tanpa login. */
  function buildAppsExportRows(apps, nameByCat) {
    var CFG = window.APLIKASIKU_CONFIG || {};
    var base = String(CFG.SITE_URL || "").replace(/\/+$/, "");
    var header = ["Nama", "Kategori", "Status", "Tipe Harga", "Harga (Rp)", "Unggulan", "Demo Terpasang", "Data Contoh", "Dilihat", "Slug", "URL Publik", "Deskripsi Singkat", "Tanggal Dibuat"];
    var rows = (apps || []).map(function (a) {
      var url = base ? base + "/detail.html?id=" + a.slug : "detail.html?id=" + a.slug;
      return [
        a.name || "",
        nameByCat[a.category_id] || "-",
        a.status || "",
        PRICING[a.pricing_type] || a.pricing_type || "",
        Number(a.price) || 0,
        a.is_featured ? "Ya" : "Tidak",
        a.has_demo ? "Ya" : "Tidak",
        a.demo ? "Ya" : "Tidak",
        a.view_count || 0,
        a.slug || "",
        url,
        a.short_description || "",
        UI.fmtDate(a.created_at)
      ];
    });
    return { header: header, rows: rows };
  }
  AD.buildAppsExportRows = buildAppsExportRows;

  function exportApps() {
    var q = APP_STATE.search.toLowerCase();
    var apps = APP_STATE.apps.filter(function (a) {
      return !q || (a.name || "").toLowerCase().indexOf(q) > -1;
    });
    if (!apps.length) { UI.toast("warning", "Tidak ada data", "Tidak ada aplikasi pada filter ini untuk diekspor."); return; }
    var amap = {}; APP_STATE.cats.forEach(function (c) { amap[c.id] = c.name.split("(")[0].trim(); });
    var built = buildAppsExportRows(apps, amap);
    AD.exportCSV("aplikasi-aplikasikund-" + new Date().toISOString().slice(0, 10) + ".csv", built.header, built.rows);
    UI.toast("success", "CSV diunduh", apps.length + " aplikasi diekspor sesuai filter aktif.");
  }

  function renderAplikasi() {
    var el = document.getElementById("sec-aplikasi");
    el.innerHTML = h.panel("Daftar Aplikasi", '<div class="a-toolbar">' +
      '<div class="a-search"><i class="fa-solid fa-magnifying-glass"></i><input id="ap-search" placeholder="Cari nama aplikasi..."></div>' +
      '<button type="button" class="btn btn--outline btn--sm" id="ap-export" title="Unduh seluruh aplikasi sesuai pencarian aktif sebagai berkas CSV"><i class="fa-solid fa-file-csv"></i> Ekspor CSV</button>' +
      '<button class="btn btn--primary btn--sm" id="ap-add"><i class="fa-solid fa-plus"></i> Tambah Aplikasi</button></div>',
      '<div class="table-wrap" id="ap-table"></div>');
    document.getElementById("ap-add").addEventListener("click", function () { aplikasiModal(null); });
    document.getElementById("ap-export").addEventListener("click", exportApps);
    var deb;
    document.getElementById("ap-search").addEventListener("input", function (e) {
      clearTimeout(deb);
      var v = e.target.value.trim();
      deb = setTimeout(function () { APP_STATE.search = v; loadAplikasi(); }, 300);
    });
    DB.getCategories().then(function (c) { APP_STATE.cats = c; });
    loadAplikasi();
    function loadAplikasi() {
      DB.getApplications({ limit: 500 }).then(function (r) {
        var apps = r.items || r;
        APP_STATE.apps = apps; /* untuk ekspor CSV (bukan hanya tampilan) */
        var q = APP_STATE.search.toLowerCase();
        if (q) apps = apps.filter(function (a) { return (a.name || "").toLowerCase().indexOf(q) > -1; });
        var amap = {}; APP_STATE.cats.forEach(function (c) { amap[c.id] = c.name.split("(")[0].trim(); });
        DB.getCategories().then(function (cats) {
          cats.forEach(function (c) { amap[c.id] = c.name.split("(")[0].trim(); });
          document.getElementById("ap-table").innerHTML = '<table class="table"><thead><tr><th>Aplikasi</th><th>Kategori</th><th>Harga</th><th>Status</th><th>Unggulan</th><th style="width:130px">Aksi</th></tr></thead><tbody>' +
            apps.map(function (a) {
              var p = UI.priceInfo(a);
              return "<tr><td>" + UI.imgTag(a.thumbnail_url, "thumb " + a.name, "t-thumb") + " <span class='t-strong'>" + esc(a.name) + "</span>" +
                (a.has_demo ? ' <span class="badge badge--demo" title="Demo index.html terpasang"><i class="fa-solid fa-flask"></i>Demo</span>' : "") + "</td>" +
                "<td>" + esc(amap[a.category_id] || "-") + "</td>" +
                "<td>" + p.main + "<div class='muted' style='font-size:.72rem'>" + esc(PRICING[a.pricing_type] || "-") + "</div></td>" +
                "<td>" + UI.badgeStatus(a.status) + "</td>" +
                '<td><label class="switch"><input type="checkbox" data-feat="' + a.id + '"' + (a.is_featured ? " checked" : "") + "><i></i></label></td>" +
                '<td><div class="t-actions"><button class="icon-btn" data-edit="' + a.id + '" title="Edit"><i class="fa-solid fa-pen"></i></button>' +
                '<button class="icon-btn" data-view="' + a.slug + '" title="Lihat publik"><i class="fa-solid fa-eye"></i></button>' +
                '<button class="icon-btn icon-btn--danger" data-del="' + a.id + '" title="Hapus"><i class="fa-solid fa-trash"></i></button></div></td></tr>';
            }).join("") + "</tbody></table>" +
            (!apps.length ? '<div class="a-empty"><i class="fa-solid fa-cubes"></i>Belum ada aplikasi. Klik "Tambah Aplikasi".</div>' : "");
          el.querySelectorAll("[data-edit]").forEach(function (b) {
            b.addEventListener("click", function () { aplikasiModal(apps.find(function (a) { return a.id === b.dataset.edit; })); });
          });
          el.querySelectorAll("[data-view]").forEach(function (b) {
            b.addEventListener("click", function () { window.open("detail.html?id=" + b.dataset.view, "_blank"); });
          });
          el.querySelectorAll("[data-feat]").forEach(function (cb) {
            cb.addEventListener("change", function () {
              var a = apps.find(function (x) { return x.id === cb.dataset.feat; });
              DB.upsertApplication({ id: a.id, is_featured: cb.checked }).then(function () {
                UI.toast("success", cb.checked ? "Ditandai unggulan" : "Diturunkan dari unggulan", a.name);
              }).catch(h.errToast);
            });
          });
          el.querySelectorAll("[data-del]").forEach(function (b) {
            b.addEventListener("click", function () {
              if (!AD.guardDelete("aplikasi")) return;
              var a = apps.find(function (x) { return x.id === b.dataset.del; });
              UI.confirmModal({ title: "Hapus aplikasi?", message: '"' + a.name + '" akan dihapus permanen dari katalog.', yesLabel: "Hapus", danger: true }).then(function (ok) {
                if (!ok) return;
                DB.deleteApplication(a.id).then(function () { UI.toast("success", "Aplikasi dihapus", a.name); loadAplikasi(); }).catch(h.errToast);
              });
            });
          });
        });
      }).catch(h.errToast);
    }
  }

  function aplikasiModal(app) {
    var catOpts = APP_STATE.cats.map(function (c) { return { v: c.id, t: c.name }; });
    /* keadaan demo dipakai bersama oleh onMount & onSave — deklarasikan
       di lingkup aplikasiModal, BUKAN di dalam onMount */
    var pendingDemo = null;   /* file terpilih, menunggu tombol Simpan */
    var existingDemo = null;  /* meta demo yang sudah terpasang */
    var originalDl = false;
    h.openFormModal({
      title: app ? "Edit Aplikasi" : "Tambah Aplikasi",
      body:
        h.field('Nama Aplikasi *', h.inp("f-name", app && app.name, "text", "cth: Sistem Manajemen Sekolah", true)) +
        h.field('Kategori *', h.selectHTML("f-cat", catOpts, app && app.category_id), false, "") +
        h.field('Status', h.selectHTML("f-status", STATUS_APP, app ? app.status : "Tersedia")) +
        h.field('Tipe Harga', h.selectHTML("f-pricing", Object.keys(PRICING).map(function (k) { return { v: k, t: PRICING[k] }; }), app ? app.pricing_type : "konsultasi")) +
        h.field('Harga (Rp, isi 0 jika konsultasi/gratis)', h.inp("f-price", app ? app.price : 0, "number", "3500000")) +
        h.field('Thumbnail — URL', h.inp("f-thumb", app && app.thumbnail_url, "text", "https://... atau hasil upload")) +
        h.field('Thumbnail — Upload', '<div class="upload-row"><label class="file-label"><input type="file" id="f-thumb-file" accept="image/*"><i class="fa-solid fa-upload"></i> Pilih Gambar</label><img id="f-thumb-prev" class="upload-preview" alt="preview"></div>', true) +
        h.field('Deskripsi Singkat *', h.ta("f-short", app && app.short_description, 2, "1-2 kalimat untuk kartu katalog"), true) +
        h.field('Deskripsi Lengkap *', h.ta("f-full", app && app.full_description, 6, "Beberapa paragraf. Pisahkan paragraf dengan baris kosong."), true) +
        h.field('Latar Belakang Kebutuhan', h.ta("f-bg", app && app.background, 3, "Mengapa aplikasi ini dibuat?"), true) +
        h.field('Manfaat (satu per baris)', h.ta("f-benefits", h.lines(app && app.benefits), 4, "Manfaat 1\nManfaat 2"), true) +
        h.field('Fitur Utama * (satu per baris)', h.ta("f-features", h.lines(app && app.features), 6, "Fitur 1\nFitur 2"), true) +
        h.field('Screenshot (satu URL per baris)', h.ta("f-shots", h.lines(app && app.screenshots), 3, "https://..."), true) +
        h.field('Screenshot — Upload (bisa lebih dari satu)', '<label class="file-label"><input type="file" id="f-shots-file" accept="image/*" multiple><i class="fa-solid fa-images"></i> Pilih Gambar</label><div class="up-list" id="f-shots-list"></div>', true) +
        h.field('Link Demo (boleh kosong)', h.inp("f-demo", app && app.demo_url, "url", "https://demo...")) +
        h.field('Link Aplikasi Utama (boleh kosong)', h.inp("f-appurl", app && app.application_url, "url", "https://...")) +
        h.field('Aplikasi Demo — Unggah index.html (opsional)',
          '<div class="demo-up">' +
            '<div id="f-demo-status" class="up-list"></div>' +
            '<div class="upload-row"><label class="file-label"><input type="file" id="f-demo-file" accept=".html,.htm,text/html"><i class="fa-solid fa-file-code"></i> Pilih File index.html</label></div>' +
            '<div style="display:flex;align-items:center;gap:10px;margin-top:8px"><label class="switch"><input type="checkbox" id="f-demo-dl"' + (app && app.demo_allow_download ? " checked" : "") + '><i></i></label><span style="font-size:.85rem;color:var(--text-2)">Izinkan pengunjung mengunduh file demo</span></div>' +
            '<span class="hint">Unggah 1 file index.html mandiri (CSS/JS inline atau lewat CDN, gambar base64), maksimal 5MB. Pengunjung dapat MELIHAT demo lewat tombol Coba Demo di halaman demo.html yang berjalan dalam frame terisolasi — tanpa tautan file langsung; demo boleh memakai localStorage. Tombol unduh hanya muncul bila izin di atas dicentang.</span>' +
          '</div>', true) +
        h.field('Link Video Demo / YouTube (opsional)', h.inp("f-video", app && app.video_url, "url", "https://www.youtube.com/watch?v=..."), false,
          "Tempel tautan YouTube bentuk apa pun: watch?v=..., youtu.be/..., /shorts/..., atau /embed/... (Vimeo & Google Drive juga didukung). Video harus Publik/Tidak Terdaftar dan mengizinkan penyematan (Allow embedding).") +
        h.field('Target Pengguna', h.inp("f-target", app && app.target_users, "text", "cth: Sekolah, yayasan, UMKM"), true) +
        h.field('Teknologi (satu per baris)', h.ta("f-tech", h.lines(app && app.tech), 3, "HTML5\nSupabase"), true) +
        h.field('Tandai sebagai Aplikasi Unggulan', '<label class="switch"><input type="checkbox" id="f-featured"' + (app && app.is_featured ? " checked" : "") + '><i></i></label>', true) +
        /* v1.5: ID checkbox diubah ke f-demo-flag — sebelumnya bentrok
           dengan input URL "Link Demo" yang juga ber-ID f-demo */
        h.field('Tandai sebagai Data Contoh (label "Contoh" pada kartu)', '<label class="switch"><input type="checkbox" id="f-demo-flag"' + (app && app.demo ? " checked" : "") + '><i></i></label>', true),
      onMount: function (form) {
        var prev = form.querySelector("#f-thumb-prev");
        var syncPrev = function () { var u = form.querySelector("#f-thumb").value.trim(); if (u) prev.src = u; };
        form.querySelector("#f-thumb").addEventListener("change", syncPrev);
        if (app && app.thumbnail_url) { prev.src = app.thumbnail_url; }
        prev.onerror = function () { prev.removeAttribute("src"); };
        form.querySelector("#f-thumb-file").addEventListener("change", function () {
          var file = this.files[0]; if (!file) return;
          UI.toast("info", "Mengunggah thumbnail...", file.name + " — mohon tunggu sebentar.");
          uploadOne(file, function (url) {
            form.querySelector("#f-thumb").value = url;
            prev.src = url;
            UI.toast("success", "Thumbnail terunggah", MODE === "demo" ? "Demo: tersimpan sementara di browser." : url.slice(0, 60) + "...");
          });
        });
        var shotsTA = form.querySelector("#f-shots");
        form.querySelector("#f-shots-file").addEventListener("change", function () {
          var files = Array.from(this.files); if (!files.length) return;
          uploadMany(files, function (urls) {
            shotsTA.value = (shotsTA.value.trim() ? shotsTA.value.trim() + "\n" : "") + urls.join("\n");
            renderShotList();
            UI.toast("success", urls.length + " screenshot terunggah");
          });
        });
        function renderShotList() {
          var arr = h.toLines(shotsTA.value);
          form.querySelector("#f-shots-list").innerHTML = arr.map(function (u, i) {
            return '<div class="up-item"><i class="fa-solid fa-circle-check"></i><span>' + esc(u.length > 48 ? u.slice(0, 48) + "..." : u) + '</span><button type="button" data-rm="' + i + '"><i class="fa-solid fa-xmark"></i></button></div>';
          }).join("");
          form.querySelectorAll("[data-rm]").forEach(function (b) {
            b.addEventListener("click", function () {
              var arr2 = h.toLines(shotsTA.value); arr2.splice(Number(b.dataset.rm), 1); shotsTA.value = arr2.join("\n"); renderShotList();
            });
          });
        }
        renderShotList();
        function uploadOne(file, cb) {
          DB.uploadImage(file, "thumbnails").then(cb).catch(function (e) { UI.toast("error", "Upload gagal", String(e.message || e)); });
        }
        function uploadMany(files, cb) {
          var urls = [], done = 0;
          files.forEach(function (f) {
            DB.uploadImage(f, "screenshots").then(function (u) {
              urls.push(u); if (++done === files.length) cb(urls);
            }).catch(function (e) { if (++done === files.length && urls.length) cb(urls); else if (done === files.length) UI.toast("error", "Upload gagal", String(e.message || e)); });
          });
        }

        /* ---------- Aplikasi Demo (index.html) ---------- */
        var statusBox = form.querySelector("#f-demo-status");
        var dlCb = form.querySelector("#f-demo-dl");
        function fmtSize(b) {
          b = Number(b) || 0;
          if (b < 1024) return b + " B";
          if (b < 1024 * 1024) return (b / 1024).toFixed(1) + " KB";
          return (b / 1048576).toFixed(2) + " MB";
        }
        function renderDemoStatus() {
          if (pendingDemo) {
            statusBox.innerHTML = '<div class="up-item"><i class="fa-solid fa-file-code"></i><span>Siap diunggah: <b>' + esc(pendingDemo.file_name) + "</b> (" + fmtSize(pendingDemo.size_bytes) + ') — tersimpan saat menekan Simpan</span><button type="button" data-demo-rm title="Batalkan pilihan"><i class="fa-solid fa-xmark"></i></button></div>';
          } else if (existingDemo) {
            statusBox.innerHTML = '<div class="up-item"><i class="fa-solid fa-circle-check"></i><span>Demo terpasang: <b>' + esc(existingDemo.file_name) + "</b> (" + fmtSize(existingDemo.size_bytes) + ") · izin unduh: " + (existingDemo.allow_download ? "ya" : "tidak") + '</span>' +
              '<button type="button" data-demo-view title="Pratinjau demo"><i class="fa-solid fa-eye"></i></button>' +
              '<button type="button" data-demo-del title="Hapus demo"><i class="fa-solid fa-trash"></i></button></div>';
          } else {
            statusBox.innerHTML = '<div class="up-item" style="color:var(--text-3)"><i class="fa-solid fa-circle-info"></i><span>Belum ada demo terpasang.</span></div>';
          }
          var v = statusBox.querySelector("[data-demo-view]");
          if (v) v.addEventListener("click", function () { window.open("demo.html?app=" + encodeURIComponent(app.id), "_blank"); });
          var d = statusBox.querySelector("[data-demo-del]");
          if (d) d.addEventListener("click", function () {
            UI.confirmModal({ title: "Hapus demo?", message: "File demo akan dihapus dan tombol Coba Demo hilang dari halaman publik aplikasi ini.", yesLabel: "Hapus", danger: true }).then(function (ok) {
              if (!ok) return;
              DB.deleteDemo(app.id).then(function () {
                existingDemo = null; pendingDemo = null;
                renderDemoStatus();
                UI.toast("success", "Demo dihapus", "Tombol Coba Demo tidak lagi tampil pada halaman publik.");
                renderAplikasi(); /* segarkan tabel di belakang modal (badge Demo) */
              }).catch(h.errToast);
            });
          });
          var r = statusBox.querySelector("[data-demo-rm]");
          if (r) r.addEventListener("click", function () { pendingDemo = null; renderDemoStatus(); });
        }
        if (app && typeof DB.getDemoByApp === "function") {
          DB.getDemoByApp(app.id, false).then(function (d) {
            if (d) { existingDemo = d; originalDl = !!d.allow_download; dlCb.checked = !!d.allow_download; }
            renderDemoStatus();
          }).catch(function () { renderDemoStatus(); });
        } else {
          renderDemoStatus();
        }
        form.querySelector("#f-demo-file").addEventListener("change", function () {
          var file = this.files[0];
          this.value = ""; /* reset agar memilih file yang sama tetap memicu event */
          if (!file) return;
          var maxMB = MODE === "demo" ? 1.5 : 5;
          if (file.size > maxMB * 1024 * 1024) {
            UI.toast("error", "File terlalu besar", "Ukuran maksimal " + maxMB + " MB" + (MODE === "demo" ? " pada Mode Demo (batas localStorage)." : "."));
            return;
          }
          var fr = new FileReader();
          fr.onload = function () {
            pendingDemo = { file_name: file.name, content: String(fr.result), size_bytes: file.size };
            renderDemoStatus();
            UI.toast("info", "File siap disimpan", file.name + " (" + fmtSize(file.size) + ") — tekan Simpan untuk memasang demo.");
          };
          fr.onerror = function () { UI.toast("error", "Gagal membaca file", "Coba pilih ulang file index.html."); };
          fr.readAsText(file);
        });
      },
      onSave: function (form, done) {
        var name = form.querySelector("#f-name").value.trim();
        var cat = form.querySelector("#f-cat").value;
        var short = form.querySelector("#f-short").value.trim();
        var full = form.querySelector("#f-full").value.trim();
        var feats = h.toLines(form.querySelector("#f-features").value);
        if (!name || !cat || !short || !full || !feats.length) {
          UI.toast("error", "Data belum lengkap", "Nama, kategori, deskripsi, dan minimal satu fitur wajib diisi.");
          return done(false);
        }
        var row = {
          id: app ? app.id : null, name: name, slug: app ? app.slug : H.slugify(name),
          category_id: cat, short_description: short, full_description: full,
          background: form.querySelector("#f-bg").value.trim(),
          benefits: h.toLines(form.querySelector("#f-benefits").value),
          features: feats,
          thumbnail_url: form.querySelector("#f-thumb").value.trim(),
          screenshots: h.toLines(form.querySelector("#f-shots").value),
          demo_url: form.querySelector("#f-demo").value.trim(),
          application_url: form.querySelector("#f-appurl").value.trim(),
          video_url: form.querySelector("#f-video").value.trim(),
          price: Number(form.querySelector("#f-price").value) || 0,
          pricing_type: form.querySelector("#f-pricing").value,
          status: form.querySelector("#f-status").value,
          target_users: form.querySelector("#f-target").value.trim(),
          tech: h.toLines(form.querySelector("#f-tech").value),
          is_featured: form.querySelector("#f-featured").checked,
          /* v1.5: baca checkbox dengan ID barunya */
          demo: form.querySelector("#f-demo-flag").checked
        };
        /* VALIDASI TERPUSAT — aturan sama untuk tambah & edit */
        var check = AD.validators.validateApp(row);
        if (!check.ok) {
          UI.toast("error", check.title, check.msg);
          return done(false);
        }
        DB.upsertApplication(check.row).then(function (saved) {
          var appId = (saved && saved.id) || check.row.id || (app && app.id);
          var finish = function () {
            UI.toast("success", app ? "Aplikasi diperbarui" : "Aplikasi ditambahkan", name);
            done(); renderAplikasi();
          };
          /* Pasang/perbarui demo index.html bila ada pilihan baru,
             atau cukup sinkronkan izin unduh bila sakelarnya berubah */
          if (!appId || typeof DB.saveDemo !== "function") { finish(); return; }
          var dl = form.querySelector("#f-demo-dl").checked;
          if (pendingDemo) {
            DB.saveDemo(appId, { file_name: pendingDemo.file_name, content: pendingDemo.content, size_bytes: pendingDemo.size_bytes, allow_download: dl })
              .then(function () {
                UI.toast("success", "Demo terpasang", pendingDemo.file_name + " kini bisa dicoba pengunjung lewat tombol Coba Demo.");
                finish();
              })
              .catch(function (e) { h.errToast(e); finish(); });
          } else if (existingDemo && dl !== originalDl) {
            DB.getDemoByApp(appId, true).then(function (d) {
              if (!d) return null;
              return DB.saveDemo(appId, { file_name: d.file_name, content: d.content, size_bytes: d.size_bytes, allow_download: dl });
            }).then(function () { finish(); })
              .catch(function (e) { h.errToast(e); finish(); });
          } else finish();
        }).catch(function (e) { h.errToast(e); done(false); });
      }
    });
  }

  AD.registerSection("aplikasi", { title: "Manajemen Aplikasi", icon: "fa-cubes", render: renderAplikasi, order: 30 });
})();

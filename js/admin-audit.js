/* ============================================================
   APLIKASIKU.ND — js/admin-audit.js (v1.12 — BARU)
   ------------------------------------------------------------
   LOG AKTIVITAS (AUDIT TRAIL):
   Setiap perubahan data penting tercatat otomatis — siapa, kapan,
   tabel apa, baris apa, dan kolom apa yang berubah (dulu -> sesudah).
   - Mode Supabase : baris ditulis TRIGGER database (audit_log;
     jalankan sql/peningkatan-v1.12.sql).
   - Mode Demo     : jejak dicatat data layer demo (localStorage).
   Fitur seksi: pencarian, filter aksi/tabel, ekspor CSV seluruh
   baris sesuai filter, dan pembersihan log lama (khusus superadmin,
   retensi bawaan 90 hari).
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.admin || !APND.ui) return;
  var AD = APND.admin, h = AD.h;
  var UI = APND.ui;
  var DB = window.DB;
  var esc = UI.esc;

  var S = { list: [], q: "", action: "", table: "", loaded: false };

  var AKSI = ["insert", "update", "delete"];
  var AKSI_LABEL = { insert: "Ditambahkan", update: "Diubah", delete: "Dihapus" };

  function filteredRows() {
    return S.list.filter(function (a) {
      if (S.action && a.action !== S.action) return false;
      if (S.table && a.table_name !== S.table) return false;
      if (!S.q) return true;
      return ((a.actor_email || "") + " " + (a.row_label || "") + " " + (a.table_name || "")).toLowerCase().indexOf(S.q) > -1;
    });
  }

  function changesText(a) {
    var c = a.changes || {};
    var keys = Object.keys(c);
    if (!keys.length) return "";
    return keys.slice(0, 4).map(function (k) {
      var v = c[k];
      var lama = (v && v.length > 1 ? String(v[0]) : "").slice(0, 24);
      var baru = (v && v.length > 1 ? String(v[1]) : "").slice(0, 40);
      return "<code>" + esc(k) + "</code>: " + esc(lama) + " → " + esc(baru);
    }).join(" · ");
  }

  function exportAudit() {
    var rows = filteredRows();
    if (!rows.length) return UI.toast("warning", "Tidak ada data", "Tidak ada log pada filter ini untuk diekspor.");
    AD.exportCSV(
      "log-aktivitas-aplikasikund-" + new Date().toISOString().slice(0, 10) + ".csv",
      ["Waktu", "Aktor", "Aksi", "Tabel", "Objek", "ID Baris", "Kolom Berubah"],
      rows.map(function (a) {
        var keys = Object.keys(a.changes || {});
        return [
          UI.fmtDate(a.at, true), a.actor_email || "(publik)", AKSI_LABEL[a.action] || a.action,
          a.table_name, a.row_label || "", a.row_id || "",
          keys.join(", ")
        ];
      })
    );
    UI.toast("success", "CSV diunduh", rows.length + " baris log diekspor sesuai filter.");
  }

  function renderAudit() {
    var el = document.getElementById("sec-audit");
    el.innerHTML = h.panel("Log Aktivitas (Audit Trail)",
      '<div class="a-toolbar">' +
        '<div class="a-search"><i class="fa-solid fa-magnifying-glass"></i><input id="au-q" placeholder="Cari aktor / objek / tabel..."></div>' +
        '<select class="status-select" id="au-action"><option value="">Semua Aksi</option>' + AKSI.map(function (s) { return '<option value="' + s + '">' + AKSI_LABEL[s] + "</option>"; }).join("") + "</select>" +
        '<select class="status-select" id="au-table"><option value="">Semua Tabel</option></select>' +
        '<button type="button" class="btn btn--outline btn--sm" id="au-export" title="Unduh seluruh baris sesuai filter sebagai CSV"><i class="fa-solid fa-file-csv"></i> Ekspor CSV</button>' +
        (AD.isSuper() ? '<button type="button" class="btn btn--danger btn--sm" id="au-purge" title="Hapus log di atas 90 hari"><i class="fa-solid fa-broom"></i> Bersihkan</button>' : "") +
      "</div>",
      '<div class="a-note"><i class="fa-solid fa-clipboard-list"></i><div><b>Otomatis & di server.</b> Setiap penambahan, perubahan, dan penghapusan pada data penting (kategori, aplikasi, prospek, follow-up, testimoni, FAQ, artikel, pengaturan, tim admin) tercatat beserta pelakunya. Kiriman dari formulir publik tercatat sebagai <code>(publik)</code>. Log di atas 90 hari sebaiknya dibersihkan berkala.</div></div>' +
      '<div class="table-wrap" id="au-table-wrap"></div>');

    /* pilihan tabel diisi dari data nyata */
    var tables = [];
    S.list.forEach(function (a) { if (tables.indexOf(a.table_name) === -1) tables.push(a.table_name); });
    tables.sort();
    var selTable = document.getElementById("au-table");
    selTable.innerHTML = '<option value="">Semua Tabel</option>' + tables.map(function (t) { return "<option>" + esc(t) + "</option>"; }).join("");

    document.getElementById("au-q").addEventListener("input", function (e) { S.q = e.target.value.toLowerCase(); paint(); });
    document.getElementById("au-action").addEventListener("change", function (e) { S.action = e.target.value; paint(); });
    selTable.addEventListener("change", function (e) { S.table = e.target.value; paint(); });
    document.getElementById("au-export").addEventListener("click", exportAudit);
    var purgeBtn = document.getElementById("au-purge");
    if (purgeBtn) purgeBtn.addEventListener("click", function () {
      UI.confirmModal({
        title: "Bersihkan log lama?",
        message: "Seluruh entri log berumur lebih dari 90 hari akan dihapus permanen. Log terbaru tetap tersimpan.",
        yesLabel: "Bersihkan", danger: true
      }).then(function (ok) {
        if (!ok) return;
        purgeBtn.disabled = true;
        DB.purgeAudit(90).then(function (n) {
          UI.toast("success", "Log dibersihkan", (n || 0) + " entri di atas 90 hari telah dihapus.");
          load();
        }).catch(function (e) { h.errToast(e); purgeBtn.disabled = false; });
      });
    });

    load();

    function load() {
      if (S.loaded) { paint(); return; }
      document.getElementById("au-table-wrap").innerHTML = '<div class="skeleton" style="height:220px"></div>';
      DB.getAuditLog({ limit: 300 }).then(function (list) {
        S.list = list || [];
        S.loaded = true;
        var tables2 = [];
        S.list.forEach(function (a) { if (tables2.indexOf(a.table_name) === -1) tables2.push(a.table_name); });
        tables2.sort();
        selTable.innerHTML = '<option value="">Semua Tabel</option>' + tables2.map(function (t) { return "<option>" + esc(t) + "</option>"; }).join("");
        paint();
      }).catch(function (e) {
        document.getElementById("au-table-wrap").innerHTML = '<div class="a-empty"><i class="fa-solid fa-clipboard-list"></i>Log aktivitas belum dapat dibaca. Jalankan <code>sql/peningkatan-v1.12.sql</code> pada Supabase SQL Editor (Mode Demo tidak memerlukan ini).</div>';
        h.errToast(e);
      });
    }

    function paint() {
      var rows = filteredRows();
      document.getElementById("au-table-wrap").innerHTML =
        '<table class="table"><thead><tr><th>Waktu</th><th>Aktor</th><th>Aksi</th><th>Tabel</th><th>Objek</th><th>Perubahan</th></tr></thead><tbody>' +
        rows.map(function (a) {
          return "<tr><td style='white-space:nowrap'>" + UI.fmtDate(a.at, true) + "</td>" +
            "<td class='t-strong' style='font-size:.84rem'>" + esc(a.actor_email || "(publik)") + "</td>" +
            '<td><span class="tag tag--' + esc(a.action) + '">' + (AKSI_LABEL[a.action] || esc(a.action)) + "</span></td>" +
            "<td><code>" + esc(a.table_name) + "</code></td>" +
            "<td style='max-width:220px'>" + esc(a.row_label || "-") + "</td>" +
            '<td class="au-changes">' + (changesText(a) || '<span class="muted">—</span>') + "</td></tr>";
        }).join("") + "</tbody></table>" +
        (!rows.length ? '<div class="a-empty"><i class="fa-solid fa-clipboard-list"></i>Belum ada log pada filter ini.</div>' : "");
    }
  }

  /* muat data log saat boot agar seksi terbuka instan */
  var _start = AD.start;
  AD.start = function () {
    _start();
    DB.getAuditLog({ limit: 300 }).then(function (list) {
      S.list = list || [];
      S.loaded = true;
    }).catch(function () { /* tabel belum ada / demo baru — seksi memuat sendiri */ });
  };

  AD.registerSection("audit", { title: "Log Aktivitas", icon: "fa-clipboard-list", render: renderAudit, order: 30 });
})();

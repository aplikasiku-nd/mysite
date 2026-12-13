/* ============================================================
   APLIKASIKU.ND — js/admin-prospek.js (v1.6)
   Seksi Manajemen Prospek: tabel permintaan konsultasi, filter,
   ubah status, detail + riwayat follow-up, hapus.
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.admin || !APND.ui) return;
  var AD = APND.admin, h = AD.h;
  var UI = APND.ui;
  var DB = window.DB;
  var STATUS_PROSPEK = AD.constants.STATUS_PROSPEK;
  var esc = UI.esc;
  var PROSPEK_STATE = { list: [], search: "", status: "" };

  function renderProspek() {
    var el = document.getElementById("sec-prospek");
    el.innerHTML = h.panel("Permintaan & Prospek Pelanggan",
      '<div class="a-toolbar">' +
      '<div class="a-search"><i class="fa-solid fa-magnifying-glass"></i><input id="pq" placeholder="Cari nama / lembaga / WA..."></div>' +
      '<select class="status-select" id="p-status"><option value="">Semua Status</option>' + STATUS_PROSPEK.map(function (s) { return '<option>' + s + "</option>"; }).join("") + "</select></div>",
      '<div class="table-wrap" id="p-table"></div>');
    document.getElementById("pq").addEventListener("input", function (e) { PROSPEK_STATE.search = e.target.value.toLowerCase(); paint(); });
    document.getElementById("p-status").addEventListener("change", function (e) { PROSPEK_STATE.status = e.target.value; paint(); });
    DB.getInquiries().then(function (list) { PROSPEK_STATE.list = list; paint(); }).catch(h.errToast);
    function paint() {
      var rows = PROSPEK_STATE.list.filter(function (i) {
        if (PROSPEK_STATE.status && i.status !== PROSPEK_STATE.status) return false;
        if (!PROSPEK_STATE.search) return true;
        return ((i.full_name || "") + " " + (i.organization || "") + " " + (i.whatsapp || "")).toLowerCase().indexOf(PROSPEK_STATE.search) > -1;
      });
      document.getElementById("p-table").innerHTML = '<table class="table"><thead><tr><th>Pemohon</th><th>Aplikasi/Jenis</th><th>WhatsApp</th><th>Tanggal</th><th>Status</th><th style="width:110px">Aksi</th></tr></thead><tbody>' +
        rows.map(function (i) {
          return "<tr><td><span class='t-strong'>" + esc(i.full_name) + "</span><div class='muted' style='font-size:.78rem'>" + esc(i.organization || "-") + "</div></td>" +
            "<td>" + esc(i.application_name || "-") + "</td>" +
            '<td><a href="https://wa.me/' + esc(String(i.whatsapp || "").replace(/\D/g, "").replace(/^0/, "62")) + '" target="_blank" rel="noopener" style="color:var(--wa-dark);font-weight:600">' + esc(i.whatsapp || "-") + "</a></td>" +
            "<td>" + UI.fmtDate(i.created_at) + "</td>" +
            '<td><select class="status-select" data-st="' + i.id + '">' + STATUS_PROSPEK.map(function (s) { return '<option' + (i.status === s ? " selected" : "") + ">" + s + "</option>"; }).join("") + "</select></td>" +
            '<td><div class="t-actions"><button class="icon-btn" data-open="' + i.id + '" title="Detail"><i class="fa-solid fa-eye"></i></button>' +
            '<button class="icon-btn icon-btn--danger" data-del="' + i.id + '" title="Hapus"><i class="fa-solid fa-trash"></i></button></div></td></tr>';
        }).join("") + "</tbody></table>" +
        (!rows.length ? '<div class="a-empty"><i class="fa-solid fa-inbox"></i>Tidak ada prospek pada filter ini.</div>' : "");
      el.querySelectorAll("[data-st]").forEach(function (sel) {
        sel.addEventListener("change", function () {
          DB.updateInquiry(sel.dataset.st, { status: sel.value }).then(function () {
            var row = PROSPEK_STATE.list.find(function (x) { return x.id === sel.dataset.st; });
            if (row) row.status = sel.value;
            UI.toast("success", "Status diperbarui", sel.value);
          }).catch(h.errToast);
        });
      });
      el.querySelectorAll("[data-open]").forEach(function (b) {
        b.addEventListener("click", function () { detailProspek(PROSPEK_STATE.list.find(function (x) { return x.id === b.dataset.open; })); });
      });
      el.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          var i = PROSPEK_STATE.list.find(function (x) { return x.id === b.dataset.del; });
          UI.confirmModal({ title: "Hapus prospek?", message: "Data permintaan dari " + i.full_name + " akan dihapus permanen.", yesLabel: "Hapus", danger: true }).then(function (ok) {
            if (!ok) return;
            DB.deleteRow("inquiries", i.id).then(function () {
              UI.toast("success", "Prospek dihapus"); DB.getInquiries().then(function (l) { PROSPEK_STATE.list = l; paint(); });
            }).catch(h.errToast);
          });
        });
      });
    }
  }

  function detailProspek(i) {
    var waNum = String(i.whatsapp || "").replace(/\D/g, "").replace(/^0/, "62");
    h.openFormModal({
      title: "Detail Prospek — " + i.full_name,
      saveLabel: "Tutup",
      body: '<div class="field--full" style="display:flex;flex-direction:column;gap:6px;font-size:.92rem;color:var(--text-2)">' +
        "<div><b class='t-strong'>Aplikasi/Jenis:</b> " + esc(i.application_name || i.inquiry_type || "-") + "</div>" +
        "<div><b class='t-strong'>Lembaga:</b> " + esc(i.organization || "-") + "</div>" +
        "<div><b class='t-strong'>Email:</b> " + esc(i.email || "-") + "</div>" +
        "<div><b class='t-strong'>WhatsApp:</b> " + esc(i.whatsapp || "-") + "</div>" +
        "<div><b class='t-strong'>Anggaran:</b> " + esc(i.budget || "-") + "</div>" +
        "<div><b class='t-strong'>Target Selesai:</b> " + esc(i.target_date ? UI.fmtDate(i.target_date) : "-") + "</div>" +
        "<div><b class='t-strong'>Status:</b> " + esc(i.status) + "</div>" +
        '<div style="margin-top:8px"><b class="t-strong">Deskripsi Kebutuhan:</b><div style="background:var(--bg-soft);border:1px solid var(--border);border-radius:10px;padding:12px;margin-top:6px">' + esc(i.description || "-") + "</div></div>" +
        (i.desired_features ? '<div><b class="t-strong">Fitur Diinginkan:</b><div style="background:var(--bg-soft);border:1px solid var(--border);border-radius:10px;padding:12px;margin-top:6px">' + esc(i.desired_features) + "</div></div>" : "") +
        '<div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap">' +
        '<a class="btn btn--wa btn--sm" target="_blank" rel="noopener" href="https://wa.me/' + esc(waNum) + '"><i class="fa-brands fa-whatsapp"></i> Hubungi via WhatsApp</a>' +
        '<a class="btn btn--outline btn--sm" href="mailto:' + esc(i.email || "") + '"><i class="fa-solid fa-envelope"></i> Email</a></div>' +
        '<h4 style="margin-top:18px;font-family:var(--font-head);color:var(--navy-800)">Riwayat Follow-up</h4><ul class="followup-list" id="fu-list"></ul>' +
        '<div class="form-grid" style="margin-top:6px">' +
        h.field("Catatan Follow-up", h.ta("fu-note", "", 2, "cth: Sudah dihubungi, menunggu keputusan manajemen"), true) +
        h.field("Tanggal", h.inp("fu-date", new Date().toISOString().slice(0, 10), "date"), false) +
        "</div>",
      onMount: function (form) {
        loadFU();
      },
      onSave: function (form, done) {
        var note = form.querySelector("#fu-note").value.trim();
        if (!note) { UI.toast("warning", "Catatan kosong", "Tulis catatan follow-up dahulu."); return done(false); }
        DB.addFollowUp({
          inquiry_id: i.id, note: note,
          follow_up_date: form.querySelector("#fu-date").value || new Date().toISOString().slice(0, 10),
          created_by: (AD.user && AD.user.email) || "admin"
        }).then(function () {
          UI.toast("success", "Follow-up dicatat");
          done(); renderProspek();
        }).catch(function (e) { h.errToast(e); done(false); });
      }
    });
    function loadFU() {
      DB.getFollowUps(i.id).then(function (list) {
        var ul = document.getElementById("fu-list");
        if (ul) ul.innerHTML = list.length ? list.map(function (f) {
          return "<li><b>" + UI.fmtDate(f.follow_up_date || f.created_at) + " — " + esc(f.created_by || "admin") + "</b>" + esc(f.note) + "</li>";
        }).join("") : '<li style="color:var(--text-3)">Belum ada riwayat follow-up.</li>';
      }).catch(h.errToast);
    }
  }

  AD.registerSection("prospek", { title: "Manajemen Prospek", icon: "fa-user-tie", render: renderProspek });
})();

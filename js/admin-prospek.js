/* ============================================================
   APLIKASIKU.ND — js/admin-prospek.js (v1.12)
   Seksi Manajemen Prospek:
   - Dua tampilan: TABEL (rincian lengkap) dan KANBAN pipeline
     (kolom per status, seret-letakkan kartu untuk memindahkan
     status — plus tombol panah sebagai alternatif).
   - Follow-up kini punya JATUH TEMPO (due_at, opsional): kartu
     dan tabel menandai yang telat/hari ini; saat panel admin
     dibuka, SATU notifikasi ringkas dibuat otomatis bila ada
     follow-up jatuh tempo (maks 1x per hari).
   - Detail + riwayat follow-up, ekspor CSV, hapus (superadmin).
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
  var PROSPEK_STATE = { list: [], search: "", status: "", view: "tabel" };

  /* Warna kolom kanban — konsisten dengan grafik dashboard */
  var STATUS_COLORS = {
    "Baru": "#1E6FFF", "Dihubungi": "#F59E0B", "Negosiasi": "#8B5CF6",
    "Deal": "#10B981", "Tidak Lanjut": "#94A3B8"
  };

  /* Baris prospek sesuai filter aktif (dipakai tabel, kanban & ekspor CSV) */
  function filteredRows() {
    return PROSPEK_STATE.list.filter(function (i) {
      if (PROSPEK_STATE.status && i.status !== PROSPEK_STATE.status) return false;
      if (!PROSPEK_STATE.search) return true;
      return ((i.full_name || "") + " " + (i.organization || "") + " " + (i.whatsapp || "")).toLowerCase().indexOf(PROSPEK_STATE.search) > -1;
    });
  }

  /* ---------- badge jatuh tempo (v1.12) ---------- */
  function dueInfo(fu) {
    if (!fu || !fu.due_at) return null;
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var d = new Date(fu.due_at + "T00:00:00");
    if (isNaN(d)) return null;
    var diff = Math.round((d - today) / 86400000);
    if (diff < 0) return { cls: "late", txt: "Telat " + Math.abs(diff) + " hri", date: fu.due_at };
    if (diff === 0) return { cls: "today", txt: "Hari ini", date: fu.due_at };
    if (diff <= 3) return { cls: "today", txt: diff + " hari lagi", date: fu.due_at };
    return null;
  }
  function dueBadgeHTML(fu) {
    var d = dueInfo(fu);
    return d ? '<span class="fu-due fu-due--' + d.cls + '" title="Jatuh tempo ' + esc(d.date) + '"><i class="fa-solid fa-clock"></i> ' + esc(d.txt) + "</span>" : "";
  }

  /* Follow-up paling awal jatuh tempo per inquiry (untuk kartu/tabel) */
  var FU_INDEX = {}; /* inquiry_id -> follow_up terkecil due_at */
  function indexFU(list) {
    FU_INDEX = {};
    (list || []).forEach(function (f) {
      if (!f.due_at) return;
      var cur = FU_INDEX[f.inquiry_id];
      if (!cur || f.due_at < cur.due_at) FU_INDEX[f.inquiry_id] = f;
    });
  }

  /* ---------- PENGINGAT OTOMATIS (1x per hari) ---------- */
  function remindDue() {
    var KEY = "apknd_fu_remind_" + new Date().toISOString().slice(0, 10);
    try { if (localStorage.getItem(KEY)) return; } catch (e) { /* lanjut */ }
    Promise.all([DB.fetchTable("follow_ups"), DB.getInquiries()]).then(function (res) {
      var inq = {}; (res[1] || []).forEach(function (i) { inq[i.id] = i; });
      var telat = (res[0] || []).filter(function (f) {
        var i = inq[f.inquiry_id];
        if (!i || i.status === "Deal" || i.status === "Tidak Lanjut") return false;
        return !!dueInfo(f);
      });
      if (!telat.length) { try { localStorage.setItem(KEY, "1"); } catch (e) {} return; }
      var nama = telat.slice(0, 3).map(function (f) {
        var i = inq[f.inquiry_id]; return (i && i.full_name) || "prospek";
      }).join(", ");
      var pesan = telat.length + " follow-up jatuh tempo: " + nama + (telat.length > 3 ? ", dst." : "") + ".";
      DB.createNotification({
        type: "sistem", title: "Follow-up jatuh tempo",
        message: pesan, link: "#/prospek", icon: "fa-solid fa-stopwatch"
      }).catch(function () { /* tabel notifikasi belum ada — abaikan */ }).then(function () {
        try { localStorage.setItem(KEY, "1"); } catch (e) {}
        if (AD.notifikasi && AD.notifikasi.refresh) AD.notifikasi.refresh();
      });
    }).catch(function () { /* diam — pengingat bukan hal kritis */ });
  }

  /* ---------- Ekspor CSV (v1.8) ---------- */
  function exportProspek() {
    var rows = filteredRows();
    if (!rows.length) { UI.toast("warning", "Tidak ada data", "Tidak ada prospek pada filter ini untuk diekspor."); return; }
    AD.exportCSV(
      "prospek-aplikasikund-" + new Date().toISOString().slice(0, 10) + ".csv",
      ["Tanggal", "Nama Pemohon", "Lembaga", "WhatsApp", "Email", "Aplikasi/Jenis", "Anggaran", "Target Selesai", "Status", "Follow-up Jatuh Tempo", "Deskripsi Kebutuhan"],
      rows.map(function (i) {
        var fu = FU_INDEX[i.id];
        return [
          UI.fmtDate(i.created_at), i.full_name || "", i.organization || "",
          i.whatsapp || "", i.email || "", i.application_name || i.inquiry_type || "Custom",
          i.budget || "", i.target_date ? UI.fmtDate(i.target_date) : "",
          i.status || "Baru", fu ? fu.due_at : "", i.description || ""
        ];
      })
    );
    UI.toast("success", "CSV diunduh", rows.length + " prospek diekspor sesuai filter aktif.");
  }

  function loadAll(paint) {
    Promise.all([
      DB.getInquiries(),
      DB.fetchTable("follow_ups").catch(function () { return []; })
    ]).then(function (res) {
      PROSPEK_STATE.list = res[0];
      indexFU(res[1]);
      paint();
    }).catch(h.errToast);
  }

  function renderProspek() {
    var el = document.getElementById("sec-prospek");
    el.innerHTML = h.panel("Permintaan & Prospek Pelanggan",
      '<div class="a-toolbar">' +
      '<div class="a-search"><i class="fa-solid fa-magnifying-glass"></i><input id="pq" placeholder="Cari nama / lembaga / WA..."></div>' +
      '<select class="status-select" id="p-status"><option value="">Semua Status</option>' + STATUS_PROSPEK.map(function (s) { return '<option>' + s + "</option>"; }).join("") + "</select>" +
      '<div class="a-view-toggle" role="group" aria-label="Tampilan prospek">' +
        '<button type="button" id="p-view-tabel" class="' + (PROSPEK_STATE.view === "tabel" ? "is-active" : "") + '" title="Tampilan tabel"><i class="fa-solid fa-table-list"></i> Tabel</button>' +
        '<button type="button" id="p-view-kanban" class="' + (PROSPEK_STATE.view === "kanban" ? "is-active" : "") + '" title="Tampilan papan pipeline"><i class="fa-solid fa-table-columns"></i> Kanban</button>' +
      "</div>" +
      '<button type="button" class="btn btn--outline btn--sm" id="p-export" title="Unduh seluruh baris sesuai filter sebagai berkas CSV"><i class="fa-solid fa-file-csv"></i> Ekspor CSV</button></div>',
      '<div id="p-body"></div>');

    document.getElementById("p-export").addEventListener("click", exportProspek);
    document.getElementById("pq").addEventListener("input", function (e) { PROSPEK_STATE.search = e.target.value.toLowerCase(); paint(); });
    document.getElementById("p-status").addEventListener("change", function (e) { PROSPEK_STATE.status = e.target.value; paint(); });
    document.getElementById("p-view-tabel").addEventListener("click", function () { PROSPEK_STATE.view = "tabel"; paint(); setActiveView(); });
    document.getElementById("p-view-kanban").addEventListener("click", function () { PROSPEK_STATE.view = "kanban"; paint(); setActiveView(); });

    function setActiveView() {
      document.getElementById("p-view-tabel").classList.toggle("is-active", PROSPEK_STATE.view === "tabel");
      document.getElementById("p-view-kanban").classList.toggle("is-active", PROSPEK_STATE.view === "kanban");
    }

    loadAll(paint);

    function paint() {
      if (PROSPEK_STATE.view === "kanban") paintKanban(); else paintTable();
    }

    /* ============ TABEL ============ */
    function paintTable() {
      var rows = filteredRows();
      document.getElementById("p-body").innerHTML = '<div class="table-wrap"><table class="table"><thead><tr><th>Pemohon</th><th>Aplikasi/Jenis</th><th>WhatsApp</th><th>Tanggal</th><th>Status</th><th style="width:110px">Aksi</th></tr></thead><tbody>' +
        rows.map(function (i) {
          var fu = FU_INDEX[i.id];
          return "<tr><td><span class='t-strong'>" + esc(i.full_name) + "</span><div class='muted' style='font-size:.78rem'>" + esc(i.organization || "-") + "</div>" +
            (fu ? '<div style="margin-top:4px">' + dueBadgeHTML(fu) + "</div>" : "") + "</td>" +
            "<td>" + esc(i.application_name || "-") + "</td>" +
            '<td><a href="https://wa.me/' + esc(String(i.whatsapp || "").replace(/\D/g, "").replace(/^0/, "62")) + '" target="_blank" rel="noopener" style="color:var(--wa-dark);font-weight:600">' + esc(i.whatsapp || "-") + "</a></td>" +
            "<td>" + UI.fmtDate(i.created_at) + "</td>" +
            '<td><select class="status-select" data-st="' + i.id + '">' + STATUS_PROSPEK.map(function (s) { return '<option' + (i.status === s ? " selected" : "") + ">" + s + "</option>"; }).join("") + "</select></td>" +
            '<td><div class="t-actions"><button class="icon-btn" data-open="' + i.id + '" title="Detail"><i class="fa-solid fa-eye"></i></button>' +
            '<button class="icon-btn icon-btn--danger" data-del="' + i.id + '" title="Hapus"><i class="fa-solid fa-trash"></i></button></div></td></tr>';
        }).join("") + "</tbody></table></div>" +
        (!rows.length ? '<div class="a-empty"><i class="fa-solid fa-inbox"></i>Tidak ada prospek pada filter ini.</div>' : "");
      bindRowActions(document.getElementById("p-body"));
    }

    /* ============ KANBAN (v1.12) ============ */
    function paintKanban() {
      var rows = filteredRows();
      var cols = STATUS_PROSPEK.map(function (s) {
        var cards = rows.filter(function (i) { return (i.status || "Baru") === s; });
        return '<div class="kb-col" data-col="' + esc(s) + '">' +
          '<div class="kb-col__head"><span><span class="kb-dot" style="background:' + (STATUS_COLORS[s] || "#94A3B8") + '"></span>' + esc(s) + "</span>" +
          '<span class="kb-col__count">' + cards.length + "</span></div>" +
          cards.map(cardHTML).join("") +
          (cards.length ? "" : '<div class="kb-col__empty muted" style="font-size:.78rem;padding:10px 4px">Tidak ada kartu</div>') +
          "</div>";
      }).join("");
      document.getElementById("p-body").innerHTML =
        '<div class="a-note" style="margin-bottom:12px"><i class="fa-solid fa-hand-pointer"></i><div><b>Pipeline prospek.</b> Seret kartu ke kolom lain untuk mengubah status, atau gunakan tombol panah pada kartu. Klik kartu untuk membuka detail & mencatat follow-up.</div></div>' +
        '<div class="kb-board" id="kb-board">' + cols + "</div>";
      bindKanban();
    }

    function cardHTML(i) {
      var fu = FU_INDEX[i.id];
      return '<div class="kb-card" draggable="true" data-card="' + i.id + '">' +
        '<div class="kb-card__name">' + esc(i.full_name) + "</div>" +
        '<div class="kb-card__meta">' + esc(i.application_name || i.inquiry_type || "Custom") +
          (i.organization ? " · " + esc(i.organization) : "") + "</div>" +
        '<div class="kb-card__meta">' + UI.fmtDate(i.created_at) + (i.whatsapp ? " · " + esc(i.whatsapp) : "") + "</div>" +
        (fu ? dueBadgeHTML(fu) : "") +
        '<div class="kb-card__acts">' +
          '<button class="icon-btn" data-move-left="' + i.id + '" title="Mundur satu status"><i class="fa-solid fa-arrow-left"></i></button>' +
          '<button class="icon-btn" data-open="' + i.id + '" title="Detail & follow-up"><i class="fa-solid fa-eye"></i></button>' +
          '<button class="icon-btn" data-move-right="' + i.id + '" title="Maju satu status"><i class="fa-solid fa-arrow-right"></i></button>' +
        "</div></div>";
    }

    function setStatus(id, status) {
      DB.updateInquiry(id, { status: status }).then(function () {
        var row = PROSPEK_STATE.list.find(function (x) { return x.id === id; });
        if (row) row.status = status;
        UI.toast("success", "Status diperbarui", status);
      }).catch(h.errToast);
    }

    function bindKanban() {
      var board = document.getElementById("kb-board");
      if (!board) return;
      bindRowActions(board);
      /* seret & letakkan */
      board.querySelectorAll(".kb-card").forEach(function (card) {
        card.addEventListener("dragstart", function () { card.classList.add("is-drag"); try { card.style.opacity = ""; } catch (e) {} });
        card.addEventListener("dragend", function () { card.classList.remove("is-drag"); board.querySelectorAll(".kb-col").forEach(function (c) { c.classList.remove("is-over"); }); });
      });
      board.querySelectorAll(".kb-col").forEach(function (col) {
        col.addEventListener("dragover", function (e) { e.preventDefault(); col.classList.add("is-over"); });
        col.addEventListener("dragleave", function (e) { if (!col.contains(e.relatedTarget)) col.classList.remove("is-over"); });
        col.addEventListener("drop", function (e) {
          e.preventDefault();
          col.classList.remove("is-over");
          var card = board.querySelector(".kb-card.is-drag");
          var id = card && card.dataset.card;
          if (!id) return;
          var target = col.dataset.col;
          var row = PROSPEK_STATE.list.find(function (x) { return x.id === id; });
          if (row && row.status !== target) setStatus(id, target);
        });
      });
    }

    /* aksi kartu & baris: pindah status, detail, hapus */
    function bindRowActions(scope) {
      scope.querySelectorAll("[data-st]").forEach(function (sel) {
        sel.addEventListener("change", function () { setStatus(sel.dataset.st, sel.value); });
      });
      scope.querySelectorAll("[data-move-left]").forEach(function (b) {
        b.addEventListener("click", function (e) { e.stopPropagation(); shiftStatus(b.dataset.moveLeft, -1); });
      });
      scope.querySelectorAll("[data-move-right]").forEach(function (b) {
        b.addEventListener("click", function (e) { e.stopPropagation(); shiftStatus(b.dataset.moveRight, 1); });
      });
      scope.querySelectorAll("[data-open]").forEach(function (b) {
        b.addEventListener("click", function (e) {
          e.stopPropagation();
          detailProspek(PROSPEK_STATE.list.find(function (x) { return x.id === b.dataset.open; }));
        });
      });
      scope.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          if (!AD.guardDelete("prospek")) return;
          var i = PROSPEK_STATE.list.find(function (x) { return x.id === b.dataset.del; });
          UI.confirmModal({ title: "Hapus prospek?", message: "Data permintaan dari " + i.full_name + " akan dihapus permanen.", yesLabel: "Hapus", danger: true }).then(function (ok) {
            if (!ok) return;
            DB.deleteRow("inquiries", i.id).then(function () {
              UI.toast("success", "Prospek dihapus");
              PROSPEK_STATE.list = PROSPEK_STATE.list.filter(function (x) { return x.id !== i.id; });
              paint();
            }).catch(h.errToast);
          });
        });
      });
    }

    function shiftStatus(id, arah) {
      var row = PROSPEK_STATE.list.find(function (x) { return x.id === id; });
      if (!row) return;
      var idx = STATUS_PROSPEK.indexOf(row.status || "Baru");
      var next = STATUS_PROSPEK[Math.max(0, Math.min(STATUS_PROSPEK.length - 1, idx + arah))];
      if (next !== row.status) setStatus(id, next);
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
        h.field("Jatuh Tempo (opsional, v1.12)", h.inp("fu-due", "", "date"), false, "Bila diisi, kartu prospek & dashboard menandai follow-up yang mendekati/lewat batas waktu ini.") +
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
          due_at: form.querySelector("#fu-due").value || null,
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
          return "<li><b>" + UI.fmtDate(f.follow_up_date || f.created_at) + " — " + esc(f.created_by || "admin") + "</b>" + esc(f.note) +
            (f.due_at ? " <span class='fu-due fu-due--today'><i class='fa-solid fa-clock'></i> " + esc(f.due_at) + "</span>" : "") + "</li>";
        }).join("") : '<li style="color:var(--text-3)">Belum ada riwayat follow-up.</li>';
      }).catch(h.errToast);
    }
  }

  /* ---------- integrasi bootstrap: pengingat jatuh tempo (v1.12) ---------- */
  var _start = AD.start;
  AD.start = function () {
    _start();
    setTimeout(remindDue, 900);
  };

  AD.registerSection("prospek", { title: "Manajemen Prospek", icon: "fa-user-tie", render: renderProspek, order: 50 });
})();

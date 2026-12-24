/* ============================================================
   APLIKASIKU.ND — js/admin-ringkasan.js (v1.10, pesan GRANT v1.11.1)
   ------------------------------------------------------------
   RINGKASAN BULANAN OTOMATIS:
   1. ensureSummaries() — dijalankan OTOMATIS setiap panel admin
      dibuka: menghitung ringkasan untuk semua bulan TERTUTUP
      (hingga bulan lalu) yang belum tersimpan, langsung dari data
      inquiries / applications / follow_ups. Ringkasan baru
      disimpan sebagai snapshot pada tabel monthly_summaries dan
      menimbulkan SATU notifikasi + toast.
   2. Seksi menu "Ringkasan Bulanan":
      - Kartu bulan BERJALAN (live, mengikuti data terkini) dengan
        delta naik/turun dibanding bulan lalu.
      - Panel sorotan ringkasan bulan lalu (hasil otomatis) dengan
        teks naratif siap salin.
      - Riwayat ringkasan tersimpan + Ekspor CSV (per baris &
        seluruh riwayat) + modal detail.
   3. Mode Supabase memerlukan sql/notifikasi-ringkasan.sql (tabel
      monthly_summaries + notifications). Tanpa itu seksi tetap
      tampil dengan petunjuk, tidak pernah crash.

   Catatan metodologi (dipakai juga di SQL & uji):
   - Prospek Masuk   : jumlah inquiry yang dibuat pada bulan tsb.
   - Deal            : inquiry bulan tsb yang kini berstatus Deal.
   - Konversi        : Deal / Prospek Masuk (%).
   - Follow-up       : catatan follow_ups yang dibuat bulan tsb.
   - Aplikasi Baru   : applications yang dibuat bulan tsb.
   - Aplikasi Diperbarui : applications dengan updated_at bulan tsb
     yang berbeda dari created_at (edit nyata, bukan baris baru).
   - Kebutuhan Teratas   : jenis inquiry paling sering bulan tsb.
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.admin || !APND.ui) return;
  var AD = APND.admin, UI = APND.ui, DB = window.DB, h = AD.h;
  var esc = UI.esc;

  var RS = AD.ringkasan = {};
  var S = { summaries: [], sqlMissing: false, denied: false, generating: false, inflight: null };

  /* Klasifikasikan error DB: 'missing' (tabel belum ada) atau
     'denied' (tabel ada, GRANT belum terpasang — v1.11.1).
     Pesan "permission denied for table ..." = PostgreSQL 42501. */
  function issueOf(err) {
    var m = String((err && err.message) || err || "");
    if (/permission denied|42501/i.test(m)) return "denied";
    if (/relation|does not exist|schema/i.test(m)) return "missing";
    return null;
  }
  function setIssue(err) {
    S.dbIssue = issueOf(err);
    S.sqlMissing = S.dbIssue === "missing";
    S.denied = S.dbIssue === "denied";
  }

  var BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

  /* =================== helper waktu =================== */
  function periodeKey(d) {
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2);
  }
  function bulanNama(p) {
    var m = parseInt(String(p).slice(5, 7), 10) - 1;
    var y = String(p).slice(0, 4);
    return (BULAN[m] || p) + " " + y;
  }
  function bulanPendek(p) {
    var m = parseInt(String(p).slice(5, 7), 10) - 1;
    return (["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"][m] || p);
  }

  /* =================== perhitungan satu periode ===================
     Fungsi MURNI (tanpa DB) — mudah diuji & dipakai ulang untuk
     bulan berjalan maupun bulan tertutup. */
  RS.computePeriod = function (period, apps, inqs, fus) {
    var inq = (inqs || []).filter(function (i) { return String(i.created_at || "").slice(0, 7) === period; });
    var deal = inq.filter(function (i) { return i.status === "Deal"; });
    var fu = (fus || []).filter(function (f) { return String(f.created_at || "").slice(0, 7) === period; });
    var added = (apps || []).filter(function (a) { return String(a.created_at || "").slice(0, 7) === period; });
    var updated = (apps || []).filter(function (a) {
      var u = String(a.updated_at || ""), c = String(a.created_at || "");
      return u.slice(0, 7) === period && u !== c;
    });
    var conv = inq.length ? Math.round((deal.length / inq.length) * 1000) / 10 : 0;

    /* kebutuhan teratas = jenis inquiry terbanyak */
    var hitung = {};
    inq.forEach(function (i) {
      var k = String(i.application_name || i.inquiry_type || "Custom").trim() || "Custom";
      hitung[k] = (hitung[k] || 0) + 1;
    });
    var top = "", topN = 0;
    Object.keys(hitung).forEach(function (k) { if (hitung[k] > topN) { topN = hitung[k]; top = k; } });

    /* komposisi status prospek bulan tsb (untuk detail/modal) */
    var status = {};
    inq.forEach(function (i) {
      var k = i.status || "Baru";
      status[k] = (status[k] || 0) + 1;
    });

    /* aplikasi yang paling banyak dilihat di antara yang baru tsb */
    var topApps = added.slice().sort(function (a, b) { return (b.view_count || 0) - (a.view_count || 0); })
      .slice(0, 3).map(function (a) { return { name: a.name, views: a.view_count || 0 }; });

    return {
      period: period,
      inquiries_total: inq.length,
      inquiries_deal: deal.length,
      follow_ups_total: fu.length,
      apps_added: added.length,
      apps_updated: updated.length,
      conversion_rate: conv,
      top_need: top,
      detail: { status: status, top_apps: topApps },
      generated_at: null /* diisi data layer saat tersimpan */
    };
  };

  /* teks naratif siap salin/ekspor dari satu baris ringkasan */
  RS.narasi = function (r) {
    if (!r) return "";
    var p = bulanNama(r.period);
    var t = "Ringkasan " + p + ": " + (r.inquiries_total || 0) + " permintaan konsultasi masuk";
    t += ", " + (r.inquiries_deal || 0) + " di antaranya menjadi deal (konversi " + (r.conversion_rate || 0) + "%).";
    t += " Tim mencatat " + (r.follow_ups_total || 0) + " follow-up.";
    t += " " + (r.apps_added || 0) + " aplikasi baru ditambahkan dan " + (r.apps_updated || 0) + " aplikasi diperbarui.";
    if (r.top_need) t += " Kebutuhan paling banyak: " + r.top_need + ".";
    return t;
  };

  /* =================== daftar bulan tertutup yang layak dibuat =================== */
  function closedPeriods(apps, inqs) {
    var now = new Date();
    var batas = new Date(now.getFullYear(), now.getMonth(), 1); /* bulan berjalan TIDAK ikut */
    var awal = new Date(batas.getFullYear(), batas.getMonth() - 11, 1); /* maksimal 12 bulan ke belakang */
    [apps, inqs].forEach(function (list) {
      (list || []).forEach(function (x) {
        var d = new Date(x.created_at || "");
        if (!isNaN(d) && d < awal) awal = new Date(d.getFullYear(), d.getMonth(), 1);
      });
    });
    if (awal > batas) awal = batas;
    var out = [];
    for (var d = new Date(awal); d < batas; d.setMonth(d.getMonth() + 1)) out.push(periodeKey(d));
    return out;
  }

  /* =================== GENERATOR OTOMATIS ===================
     Membuat ringkasan bulan-bulan tertutup yang belum tersimpan.
     Dipanggil otomatis saat start() + tombol manual pada seksi. */
  function ensureSummaries(opts) {
    opts = opts || {};
    /* bila generator sedang berjalan, ikuti janji yang sama —
       pemanggil ganda (boot + seksi) tidak menghitung ulang */
    if (S.generating) return S.inflight || Promise.resolve({ generated: 0 });
    S.generating = true;
    var job = Promise.all([
      DB.getApplications({ limit: 1000 }),
      DB.getInquiries(),
      DB.getMonthlySummaries(),
      DB.fetchTable("follow_ups").catch(function () { return []; })
    ]).then(function (res) {
      var apps = res[0].items || res[0];
      var inqs = res[1];
      var stored = res[2] || [];
      var fus = res[3] || [];
      S.dbIssue = null; S.sqlMissing = false; S.denied = false;

      var ada = {};
      stored.forEach(function (s) { ada[s.period] = s; });
      var periodes = closedPeriods(apps, inqs).filter(function (p) { return !ada[p]; });
      if (!periodes.length) { S.generating = false; S.inflight = null; return { generated: 0 }; }

      /* hitung & simpan berurutan (dari bulan terlama) */
      var dibuat = [];
      var chain = periodes.reduce(function (pr, p) {
        return pr.then(function () {
          var row = RS.computePeriod(p, apps, inqs, fus);
          return DB.upsertMonthlySummary(row).then(function (saved) {
            dibuat.push(saved || row);
          });
        });
      }, Promise.resolve());

      return chain.then(function () {
        /* SATU notifikasi untuk seluruh ringkasan baru */
        var first = dibuat[0], last = dibuat[dibuat.length - 1];
        var pesan = dibuat.length === 1
          ? "Ringkasan " + bulanNama(last.period) + " siap: " + (last.inquiries_total || 0) + " prospek masuk, " + (last.inquiries_deal || 0) + " deal."
          : dibuat.length + " ringkasan bulanan baru dibuat (" + bulanPendek(first.period) + " s.d. " + bulanPendek(last.period) + ").";
        var notif = DB.createNotification({
          type: "ringkasan", title: "Ringkasan bulanan otomatis",
          message: pesan, link: "#/ringkasan", icon: "fa-solid fa-file-lines"
        }).catch(function () { /* tabel notifikasi belum ada — ringkasan tetap sah */ });

        return notif.then(function () {
          if (!opts.silent) UI.toast("success", "Ringkasan bulanan dibuat", pesan);
          if (AD.notifikasi && AD.notifikasi.refresh) AD.notifikasi.refresh();
          return { generated: dibuat.length };
        });
      });
    }).catch(function (e) {
      setIssue(e);
      if (!opts.silent && !S.dbIssue) UI.toast("error", "Ringkasan gagal", String((e && e.message) || e));
      return { generated: 0, error: e };
    }).then(function (r) {
      S.generating = false;
      S.inflight = null;
      return r;
    });
    S.inflight = job;
    return job;
  }
  RS.ensure = ensureSummaries;

  /* =================== delta antar periode =================== */
  function delta(cur, prev) {
    if (prev === cur) return { cls: "flat", txt: "0%", title: "Sama dengan bulan lalu" };
    if (!prev) return { cls: cur > 0 ? "up" : "flat", txt: cur > 0 ? "+100%" : "0%", title: "Bulan lalu 0" };
    var pct = Math.round(((cur - prev) / prev) * 100);
    return { cls: pct > 0 ? "up" : "down", txt: (pct > 0 ? "+" : "") + pct + "%", title: "Dibanding bulan lalu: " + prev };
  }
  function deltaEl(cur, prev) {
    var d = delta(cur, prev);
    var arah = d.cls === "up" ? "fa-arrow-trend-up" : d.cls === "down" ? "fa-arrow-trend-down" : "fa-minus";
    return '<span class="rs-delta rs-delta--' + d.cls + '" title="' + esc(d.title) + '"><i class="fa-solid ' + arah + '"></i> ' + d.txt + " vs bulan lalu</span>";
  }

  /* =================== SEKSI RINGKASAN BULANAN =================== */
  function renderRingkasan() {
    var el = document.getElementById("sec-ringkasan");
    var now = new Date();
    var periodeKini = periodeKey(now);

    el.innerHTML =
      '<div class="a-panel"><div class="a-panel__head"><h2>Bulan Berjalan — ' + bulanNama(periodeKini) + '</h2>' +
        '<span class="d-live d-live--live"><span class="d-live__dot"></span>Data langsung</span></div>' +
        '<div class="a-panel__body"><div class="stat-tiles" id="rs-live"></div></div></div>' +
      '<div class="a-panel rs-highlight" id="rs-sorot"></div>' +
      '<div class="a-panel"><div class="a-panel__head"><h2>Riwayat Ringkasan Tersimpan</h2>' +
        '<div class="a-toolbar">' +
          '<button class="btn btn--outline btn--sm" id="rs-check" title="Hitung ringkasan bulan tertutup yang belum tersimpan"><i class="fa-solid fa-wand-magic-sparkles"></i> Buat Ringkasan Sekarang</button>' +
          '<button class="btn btn--primary btn--sm" id="rs-export-all"><i class="fa-solid fa-file-csv"></i> Ekspor CSV Semua</button>' +
        '</div></div>' +
        '<div class="a-panel__body"><div class="a-note"><i class="fa-solid fa-robot"></i><div><b>Otomatis.</b> Ringkasan dibuat sendiri setiap panel admin dibuka: setiap awal bulan baru, bulan yang baru lepas dihitung dari data nyata lalu disimpan sebagai snapshot + notifikasi. Angka di bawah tidak berubah walau data sumber kelak diedit/dihapus (kebijakan retensi).</div></div>' +
        '<div class="table-wrap" id="rs-table"></div></div></div>';

    document.getElementById("rs-check").addEventListener("click", function () {
      var btn = this;
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Memeriksa…';
      ensureSummaries().then(function (r) {
        paintAll();
        if (r && !r.generated && !S.dbIssue) UI.toast("info", "Semua ringkasan terkini", "Tidak ada bulan baru yang perlu dibuat.");
      }).finally(function () {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> Buat Ringkasan Sekarang';
      });
    });
    document.getElementById("rs-export-all").addEventListener("click", exportAll);

    paintAll();
    /* v1.10: bila generator boot belum selesai (race), segarkan isi
       setelah ringkasan baru tersimpan */
    ensureSummaries({ silent: true }).then(function () { paintAll(); });

    /* ---------- render isi ---------- */
    function paintAll() {
      DB.getMonthlySummaries().then(function (list) {
        S.summaries = list || [];
        S.dbIssue = null; S.sqlMissing = false; S.denied = false;
        paintSorot();
        paintTable();
        return null;
      }).catch(function (e) {
        setIssue(e);
        paintSorot();
        paintTable();
        if (S.denied) UI.toast("error", "Hak akses tabel ringkasan kurang",
          "Tabel monthly_summaries ada, tetapi GRANT belum terpasang. Jalankan sql/perbaikan-ringkasan.sql di Supabase SQL Editor, lalu muat ulang halaman.");
        else if (!S.dbIssue) UI.toast("error", "Gagal memuat ringkasan", String((e && e.message) || e));
      });
      paintLive();
    }

    /* --- 1. bulan berjalan (LIVE dari data terkini) --- */
    function paintLive() {
      Promise.all([
        DB.getApplications({ limit: 1000 }),
        DB.getInquiries(),
        DB.fetchTable("follow_ups").catch(function () { return []; }),
        DB.getMonthlySummaries().catch(function () { return []; })
      ]).then(function (res) {
        var apps = res[0].items || res[0];
        var inqs = res[1];
        var fus = res[2];
        var summaries = res[3] || [];
        var kini = RS.computePeriod(periodeKini, apps, inqs, fus);
        var periodeLalu = periodeKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
        var lalu = summaries.find(function (s) { return s.period === periodeLalu; });
        if (!lalu) lalu = RS.computePeriod(periodeLalu, apps, inqs, fus); /* fallback hitung langsung */

        var box = document.getElementById("rs-live");
        if (!box) return;
        box.innerHTML =
          tile("fa-user-tie", kini.inquiries_total, "Prospek Masuk", "", kini.inquiries_total, lalu.inquiries_total) +
          tile("fa-handshake", kini.inquiries_deal, "Deal", "green", kini.inquiries_deal, lalu.inquiries_deal) +
          tile("fa-comments", kini.follow_ups_total, "Follow-up Dicatat", "orange", kini.follow_ups_total, lalu.follow_ups_total) +
          tile("fa-cubes", kini.apps_added, "Aplikasi Baru", "purple", kini.apps_added, lalu.apps_added) +
          tile("fa-pen-to-square", kini.apps_updated, "Aplikasi Diperbarui", "", kini.apps_updated, lalu.apps_updated);

        function tile(icon, val, label, color, cur, prev) {
          return '<div class="stat-tile"><div class="stat-tile__icon' + (color ? " stat-tile__icon--" + color : "") + '"><i class="fa-solid ' + icon + '"></i></div>' +
            '<div><b>' + (val || 0).toLocaleString("id-ID") + "</b><span>" + label + "</span>" + deltaEl(cur || 0, prev || 0) + "</div></div>";
        }
      }).catch(function (e) {
        var box = document.getElementById("rs-live");
        if (box) box.innerHTML = '<div class="a-empty"><i class="fa-solid fa-triangle-exclamation"></i>Gagal memuat data bulan berjalan: ' + esc(String((e && e.message) || e)) + "</div>";
      });
    }

    /* --- 2. sorotan bulan lalu (hasil otomatis) --- */
    function paintSorot() {
      var box = document.getElementById("rs-sorot");
      if (!box) return;
      var latest = S.summaries[0];
      if (S.denied) {
        box.innerHTML = '<div class="a-panel__head"><h2>Ringkasan Bulan Lalu</h2></div><div class="a-panel__body"><div class="a-note"><i class="fa-solid fa-key"></i><div><b>Tabel ada, tetapi hak akses (GRANT) belum terpasang.</b> Database menolak pembacaan <code>monthly_summaries</code> — ini kondisi hak akses database, bukan bug aplikasi. Jalankan <code>sql/perbaikan-ringkasan.sql</code> pada Supabase SQL Editor (aman dijalankan berulang), lalu muat ulang halaman dengan Ctrl+Shift+R. (Mode Demo tidak memerlukan langkah ini.)</div></div></div>';
        return;
      }
      if (S.sqlMissing) {
        box.innerHTML = '<div class="a-panel__head"><h2>Ringkasan Bulan Lalu</h2></div><div class="a-panel__body"><div class="a-note"><i class="fa-solid fa-database"></i><div><b>Belum dapat menyimpan ringkasan.</b> Tabel <code>monthly_summaries</code> / <code>notifications</code> belum ada di database. Jalankan <code>sql/notifikasi-ringkasan.sql</code> pada Supabase SQL Editor, lalu muat ulang halaman. (Mode Demo tidak memerlukan langkah ini.)</div></div></div>';
        return;
      }
      if (!latest) {
        box.innerHTML = '<div class="a-panel__head"><h2>Ringkasan Bulan Lalu</h2></div><div class="a-panel__body">' +
          '<div class="a-empty"><i class="fa-solid fa-wand-magic-sparkles"></i>Belum ada ringkasan tersimpan. Klik "Buat Ringkasan Sekarang" — dibuat juga otomatis setiap panel dibuka.</div></div>';
        return;
      }
      var d = latest.detail || {};
      var statusRows = Object.keys(d.status || {}).map(function (k) {
        return '<span class="tag tag--baru" style="background:var(--bg-soft);color:var(--text-2)">' + esc(k) + ": <b>" + d.status[k] + "</b></span>";
      }).join(" ");
      var topApps = (d.top_apps || []).map(function (a) {
        return "<li><b>" + esc(a.name) + "</b><time>" + (a.views || 0).toLocaleString("id-ID") + " dilihat</time></li>";
      }).join("");

      box.innerHTML = '<div class="a-panel__head"><h2>Ringkasan Bulan Lalu — ' + esc(bulanNama(latest.period)) + '</h2>' +
        '<span class="tag tag--deal"><i class="fa-solid fa-robot"></i> Otomatis</span></div>' +
        '<div class="a-panel__body">' +
        '<p class="rs-narasi">' + esc(RS.narasi(latest)) + "</p>" +
        '<div class="rs-metrics">' +
          metric("fa-user-tie", latest.inquiries_total, "Prospek Masuk") +
          metric("fa-handshake", latest.inquiries_deal, "Deal") +
          metric("fa-percent", latest.conversion_rate + "%", "Konversi") +
          metric("fa-comments", latest.follow_ups_total, "Follow-up") +
          metric("fa-cubes", latest.apps_added, "Aplikasi Baru") +
          metric("fa-pen-to-square", latest.apps_updated, "Diperbarui") +
        "</div>" +
        (statusRows ? '<div class="rs-status" style="margin-top:12px">' + statusRows + "</div>" : "") +
        (topApps ? '<ul class="a-activity" style="margin-top:12px">' + topApps + "</ul>" : "") +
        '<div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap">' +
          '<button class="btn btn--outline btn--sm" data-exp="' + esc(latest.period) + '"><i class="fa-solid fa-file-csv"></i> Ekspor CSV</button>' +
          '<button class="btn btn--outline btn--sm" id="rs-copy"><i class="fa-solid fa-copy"></i> Salin Teks Ringkasan</button>' +
          '<span class="muted" style="align-self:center;font-size:.82rem">Dibuat otomatis ' + UI.fmtDate(latest.generated_at, true) + "</span>" +
        "</div></div>";

      var copyBtn = box.querySelector("#rs-copy");
      if (copyBtn) copyBtn.addEventListener("click", function () {
        var teks = RS.narasi(latest);
        function ok() { UI.toast("success", "Teks tersalin", "Tempel ke WhatsApp/email/laporan Anda."); }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(teks).then(ok).catch(function () { fallbackCopy(teks, ok); });
        } else fallbackCopy(teks, ok);
      });
      var expBtn = box.querySelector("[data-exp]");
      if (expBtn) expBtn.addEventListener("click", function () { exportOne(latest); });

      function metric(icon, val, label) {
        return '<div class="rs-metric"><i class="fa-solid ' + icon + '"></i><div><b>' + esc(String(val)) + "</b><span>" + label + "</span></div></div>";
      }
    }

    function fallbackCopy(text, ok) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); ok(); } catch (e) { UI.toast("warning", "Gagal menyalin", "Salin manual dari teks ringkasan."); }
      ta.remove();
    }

    /* --- 3. tabel riwayat --- */
    function paintTable() {
      var wrap = document.getElementById("rs-table");
      if (!wrap) return;
      var list = S.summaries;
      if (!list.length) {
        wrap.innerHTML = '<div class="a-empty"><i class="fa-solid fa-calendar-check"></i>' +
          (S.denied ? "Riwayat tidak dapat dibaca — hak akses (GRANT) tabel kurang. Jalankan sql/perbaikan-ringkasan.sql di Supabase SQL Editor." :
           S.sqlMissing ? "Riwayat tidak dapat dibaca — jalankan sql/notifikasi-ringkasan.sql (Mode Supabase)." : "Belum ada ringkasan tersimpan.") + "</div>";
        return;
      }
      wrap.innerHTML = '<table class="table"><thead><tr><th>Periode</th><th>Prospek</th><th>Deal</th><th>Konversi</th><th>Follow-up</th><th>Aplikasi Baru</th><th>Diperbarui</th><th>Kebutuhan Teratas</th><th style="width:110px">Aksi</th></tr></thead><tbody>' +
        list.map(function (r) {
          return "<tr><td class='t-strong'>" + esc(bulanNama(r.period)) + "</td><td>" + (r.inquiries_total || 0) + "</td><td>" + (r.inquiries_deal || 0) + "</td><td>" + (r.conversion_rate || 0) + "%</td><td>" + (r.follow_ups_total || 0) + "</td><td>" + (r.apps_added || 0) + "</td><td>" + (r.apps_updated || 0) + "</td><td>" + esc(r.top_need || "-") + "</td>" +
            '<td><div class="t-actions"><button class="icon-btn" data-detail="' + esc(r.period) + '" title="Detail"><i class="fa-solid fa-eye"></i></button>' +
            '<button class="icon-btn" data-csv="' + esc(r.period) + '" title="Ekspor CSV"><i class="fa-solid fa-file-csv"></i></button></div></td></tr>';
        }).join("") + "</tbody></table>";

      wrap.querySelectorAll("[data-detail]").forEach(function (b) {
        b.addEventListener("click", function () {
          var r = S.summaries.find(function (x) { return x.period === b.dataset.detail; });
          if (r) detailModal(r);
        });
      });
      wrap.querySelectorAll("[data-csv]").forEach(function (b) {
        b.addEventListener("click", function () {
          var r = S.summaries.find(function (x) { return x.period === b.dataset.csv; });
          if (r) exportOne(r);
        });
      });
    }
  }

  /* ---------- modal detail satu periode ---------- */
  function detailModal(r) {
    var d = r.detail || {};
    var statusList = Object.keys(d.status || {}).length
      ? Object.keys(d.status).map(function (k) { return "<li><b>" + esc(k) + "</b><span>" + d.status[k] + " prospek</span></li>"; }).join("")
      : '<li><span class="muted">Tidak ada prospek pada bulan ini.</span></li>';
    var appsList = (d.top_apps || []).length
      ? (d.top_apps).map(function (a) { return "<li><b>" + esc(a.name) + "</b><span>" + (a.views || 0).toLocaleString("id-ID") + " dilihat</span></li>"; }).join("")
      : '<li><span class="muted">Tidak ada aplikasi baru pada bulan ini.</span></li>';
    h.openFormModal({
      title: "Detail Ringkasan — " + bulanNama(r.period),
      saveLabel: "Tutup",
      body: '<div class="field--full">' +
        '<div class="rs-metrics">' +
          '<div class="rs-metric"><i class="fa-solid fa-user-tie"></i><div><b>' + (r.inquiries_total || 0) + "</b><span>Prospek Masuk</span></div></div>" +
          '<div class="rs-metric"><i class="fa-solid fa-handshake"></i><div><b>' + (r.inquiries_deal || 0) + "</b><span>Deal</span></div></div>" +
          '<div class="rs-metric"><i class="fa-solid fa-percent"></i><div><b>' + (r.conversion_rate || 0) + "%</b><span>Konversi</span></div></div>" +
          '<div class="rs-metric"><i class="fa-solid fa-comments"></i><div><b>' + (r.follow_ups_total || 0) + "</b><span>Follow-up</span></div></div>" +
          '<div class="rs-metric"><i class="fa-solid fa-cubes"></i><div><b>' + (r.apps_added || 0) + "</b><span>Aplikasi Baru</span></div></div>" +
          '<div class="rs-metric"><i class="fa-solid fa-pen-to-square"></i><div><b>' + (r.apps_updated || 0) + "</b><span>Diperbarui</span></div></div>" +
        "</div>" +
        '<h4 style="margin:16px 0 8px;font-family:var(--font-head);color:var(--navy-800)">Komposisi Status Prospek</h4><ul class="followup-list">' + statusList + "</ul>" +
        '<h4 style="margin:16px 0 8px;font-family:var(--font-head);color:var(--navy-800)">Aplikasi Baru Terpopuler</h4><ul class="followup-list">' + appsList + "</ul>" +
        '<div class="a-note" style="margin-top:14px"><i class="fa-solid fa-robot"></i><div>' + esc(RS.narasi(r)) + "<br><span class='muted'>Dibuat otomatis " + UI.fmtDate(r.generated_at, true) + ".</span></div></div>" +
        "</div>",
      onMount: function () { },
      onSave: function (form, done) { done(); }
    });
  }

  /* ---------- ekspor CSV ---------- */
  var HEADER = ["Periode", "Prospek Masuk", "Deal", "Konversi (%)", "Follow-up", "Aplikasi Baru", "Aplikasi Diperbarui", "Kebutuhan Teratas", "Ringkasan Teks", "Dibuat Otomatis"];
  function rowOf(r) {
    return [
      bulanNama(r.period), r.inquiries_total || 0, r.inquiries_deal || 0,
      r.conversion_rate || 0, r.follow_ups_total || 0, r.apps_added || 0,
      r.apps_updated || 0, r.top_need || "", RS.narasi(r),
      UI.fmtDate(r.generated_at, true)
    ];
  }
  function exportOne(r) {
    AD.exportCSV(
      "ringkasan-" + r.period + "-aplikasikund.csv",
      HEADER, [rowOf(r)]
    );
    UI.toast("success", "CSV diunduh", "Ringkasan " + bulanNama(r.period) + " diekspor.");
  }
  function exportAll() {
    if (!S.summaries.length) return UI.toast("warning", "Belum ada data", "Tidak ada ringkasan tersimpan untuk diekspor.");
    AD.exportCSV(
      "ringkasan-bulanan-aplikasikund-" + new Date().toISOString().slice(0, 10) + ".csv",
      HEADER, S.summaries.map(rowOf)
    );
    UI.toast("success", "CSV diunduh", S.summaries.length + " ringkasan bulanan diekspor.");
  }

  /* ---------- integrasi bootstrap: generator otomatis saat start ---------- */
  var _start = AD.start;
  AD.start = function () {
    _start();
    /* OTOMATIS: periksa & buat ringkasan bulan tertutup yang belum ada.
       Diam-diam (silent) — toast hanya muncul bila ada ringkasan baru. */
    setTimeout(function () { ensureSummaries({ silent: true }); }, 400);
  };

  AD.registerSection("ringkasan", { title: "Ringkasan Bulanan", icon: "fa-calendar-check", render: renderRingkasan, order: 20 });
})();

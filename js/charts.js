/* ============================================================
   APLIKASIKU.ND — js/charts.js (v1.9)
   ------------------------------------------------------------
   PERENDER GRAFIK SVG MURNI untuk dashboard admin.
   Tidak memakai pustaka eksternal — keluaran berupa string SVG
   inline, aman untuk Mode Demo yang dibuka langsung dari berkas
   (file://) tanpa server maupun CDN tambahan.

   API: window.APND.charts
     .bar(opts)   — grafik batang vertikal  {labels, values, color, fmt}
     .hbar(opts)  — batang horizontal       {labels, values, color, max, fmt}
     .donut(opts) — donat + legenda         {segments:[{label,value,color}], centerLabel}
   Semua fungsi menerima data kosong dan mengembalikan elemen
   "empty state" alih-alih grafik rusak.
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND = window.APND || {};
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var fmtInt = function (n) { return Number(n || 0).toLocaleString("id-ID"); };

  function empty(msg) {
    return '<div class="d-chart__empty"><i class="fa-solid fa-chart-simple"></i>' + esc(msg || "Belum ada data untuk grafik ini") + "</div>";
  }
  function fmtVal(fmt, v) { return fmt ? fmt(v) : fmtInt(v); }

  /* =================== GRAFIK BATANG VERTIKAL ===================
     opts: { labels:[..], values:[..], color, fmt, height }
     Digunakan: Prospek per Bulan. */
  function bar(opts) {
    opts = opts || {};
    var labels = opts.labels || [], values = (opts.values || []).map(Number);
    if (!values.length || values.every(function (v) { return !v; })) return empty();
    var W = 340, H = opts.height || 190, padL = 30, padB = 30, padT = 18, padR = 8;
    var iw = W - padL - padR, ih = H - padT - padB;
    var max = Math.max.apply(null, values.concat([1]));
    /* bulatkan maksimum ke kelipatan rapi agar sumbu Y terbaca */
    var step = Math.pow(10, Math.floor(Math.log(max) / Math.LN10));
    var maxAxis = Math.ceil(max / step) * step;
    if (maxAxis === max && maxAxis > step) maxAxis = max + step;
    var n = values.length;
    var slot = iw / n, bw = Math.min(slot * 0.55, 34);
    var color = opts.color || "#1E6FFF";
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Grafik batang" preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto;display:block">';
    /* garis grid horizontal (4 tingkat) + label sumbu Y */
    for (var g = 0; g <= 3; g++) {
      var gy = padT + ih - (ih * g / 3);
      var gv = Math.round(maxAxis * g / 3);
      svg += '<line x1="' + padL + '" y1="' + gy + '" x2="' + (W - padR) + '" y2="' + gy + '" stroke="#EEF2F8" stroke-width="1"/>' +
        '<text x="' + (padL - 6) + '" y="' + (gy + 4) + '" text-anchor="end" font-size="9.5" fill="#8A97AB">' + esc(fmtInt(gv)) + "</text>";
    }
    for (var i = 0; i < n; i++) {
      var bh = maxAxis ? (values[i] / maxAxis) * ih : 0;
      var x = padL + slot * i + (slot - bw) / 2;
      var y = padT + ih - bh;
      svg += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(bh, values[i] ? 2 : 0).toFixed(1) +
        '" rx="4" fill="' + color + '" opacity="' + (values[i] ? "0.92" : "0.28") + '"><title>' + esc(labels[i]) + ": " + esc(fmtVal(opts.fmt, values[i])) + "</title></rect>";
      if (values[i]) svg += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (y - 5).toFixed(1) + '" text-anchor="middle" font-size="10" font-weight="700" fill="#0A1F44">' + esc(fmtVal(opts.fmt, values[i])) + "</text>";
      svg += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="10" fill="#5A6B85">' + esc(labels[i]) + "</text>";
    }
    svg += "</svg>";
    return svg;
  }

  /* =================== BATANG HORIZONTAL ===================
     opts: { labels, values, color, max, fmt, unit }
     Digunakan: Aplikasi per Kategori & Aplikasi Terpopuler.
     Label/value dipotong (ellipsis CSS) — baris HTML, bukan SVG,
     agar pembungkusan teks panjang tetap rapi di semua lebar. */
  function hbar(opts) {
    opts = opts || {};
    var labels = opts.labels || [], values = (opts.values || []).map(Number);
    if (!values.length || values.every(function (v) { return !v; })) return empty();
    var max = opts.max || Math.max.apply(null, values.concat([1]));
    var color = opts.color || "#6366F1";
    var rows = labels.map(function (label, i) {
      var pct = max ? Math.round(values[i] / max * 100) : 0;
      return '<div class="d-hbar__row"><span class="d-hbar__label" title="' + esc(label) + '">' + esc(label) + "</span>" +
        '<span class="d-hbar__track"><span class="d-hbar__fill" style="width:' + pct + "%;background:" + color + '"></span></span>' +
        '<b class="d-hbar__val">' + esc(fmtVal(opts.fmt, values[i])) + "</b></div>";
    }).join("");
    return '<div class="d-hbar">' + rows + "</div>";
  }

  /* =================== DONAT + LEGENDA ===================
     opts: { segments:[{label,value,color}], centerLabel }
     Digunakan: Komposisi Status Prospek. */
  function donut(opts) {
    opts = opts || {};
    var segs = (opts.segments || []).filter(function (s) { return Number(s.value) > 0; });
    var total = segs.reduce(function (a, s) { return a + Number(s.value); }, 0);
    if (!total) return empty();
    var R = 15.915; /* lingkaran r=100 -> keliling 628.3; koordinat persen dibagi 6.283 */
    var C = 2 * Math.PI * R;
    var offset = 25; /* mulai dari pukul 12 */
    var svg = '<svg viewBox="0 0 42 42" role="img" aria-label="Grafik donat" class="d-donut__svg" style="width:100%;height:auto;display:block;transform:rotate(0deg)">';
    segs.forEach(function (s) {
      var frac = Number(s.value) / total;
      svg += '<circle class="d-donut__seg" cx="21" cy="21" r="' + R + '" fill="none" stroke="' + s.color + '" stroke-width="6" ' +
        'stroke-dasharray="' + (frac * 100).toFixed(2) + " " + (100 - frac * 100).toFixed(2) + '" ' +
        'stroke-dashoffset="' + offset.toFixed(2) + '"><title>' + esc(s.label) + ": " + esc(fmtInt(s.value)) + "</title></circle>";
      offset -= frac * 100;
    });
    svg += '<text x="21" y="19.5" text-anchor="middle" font-size="7.5" font-weight="800" fill="#0A1F44">' + esc(fmtInt(total)) + "</text>" +
      '<text x="21" y="26" text-anchor="middle" font-size="3.4" fill="#8A97AB">' + esc(opts.centerLabel || "TOTAL") + "</text></svg>";
    var legend = '<ul class="d-legend">' + segs.map(function (s) {
      var pct = Math.round(Number(s.value) / total * 100);
      return '<li><span class="d-legend__dot" style="background:' + s.color + '"></span><span class="d-legend__label">' + esc(s.label) + "</span>" +
        '<b>' + esc(fmtInt(s.value)) + '</b><span class="d-legend__pct">' + pct + "%</span></li>";
    }).join("") + "</ul>";
    return '<div class="d-donut"><div class="d-donut__ring">' + svg + "</div>" + legend + "</div>";
  }

  APND.charts = { bar: bar, hbar: hbar, donut: donut };
})();

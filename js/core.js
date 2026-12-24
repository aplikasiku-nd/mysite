/* ============================================================
   APLIKASIKU.ND — js/core.js (v1.5 — hasil standardisasi Tingkat 2)
   ------------------------------------------------------------
   Komponen inti UI publik: util, kartu, toast/modal, tema,
   identitas brand, navbar, reveal, FAQ, dan alat demo.
   Diakses lewat NAMESPACE EKSPLISIT window.APND — tidak ada lagi
   fungsi "menghilang" antar-IIFE (akar bug v1.2).

   Urutan muat di HTML:
     config.js -> demo-data.js -> [CDN supabase] -> supabase.js
     -> core.js -> page-<halaman>.js -> main.js

   Alias lama window.__UI tetap ada agar kompatibel dengan kode
   pihak ketiga/konsol yang sudah mengenalnya.
   ============================================================ */

(function () {
  "use strict";

  window.APND = window.APND || {};
  var CFG = window.APLIKASIKU_CONFIG || {};
  var MODE = window.APLIKASIKU_MODE || "demo";

  /* State bersama seluruh modul (satu objek, dipakai referensi) */
  var state = { settings: {}, categories: [] };
  APND.state = state;
  APND.pages = APND.pages || {};   /* diisi modul halaman: pages.home = fn */
  APND.demoTools = {};             /* diisi di bawah: alat file demo      */

  /* =================== Util =================== */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function fmtRupiah(n) {
    n = Number(n || 0);
    return "Rp " + n.toLocaleString("id-ID");
  }
  function fmtDate(iso, withTime) {
    if (!iso) return "-";
    var d = new Date(iso);
    if (isNaN(d)) return "-";
    return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) +
      (withTime ? " " + d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "");
  }
  function qs(name) {
    return new URLSearchParams(location.search).get(name) || "";
  }
  function pathSlug() {
    var m = location.pathname.match(/^\/aplikasi\/([a-z0-9-]+)\/?$/i);
    return m ? m[1] : "";
  }
  function statusClass(s) {
    if (/tersedia/i.test(s || "")) return "tersedia";
    if (/pengembangan/i.test(s || "")) return "pengembangan";
    return "segera";
  }
  /* Konversi tautan video ke URL embed yang BOLEH ditampilkan di iframe.
     YouTube menolak iframe berisi youtube.com/watch?v=... — hanya
     youtube.com/embed/... yang diizinkan (inilah penyebab error
     "www.youtube.com menolak untuk terhubung"). Mendukung semua bentuk
     tautan YouTube umum + Vimeo + Google Drive. Bila tautan tidak
     dikenali, kembalikan null (pemanggil menampilkan fallback). */
  function embedVideoUrl(raw) {
    var u = String(raw || "").trim();
    if (!u) return null;
    /* User hanya menempel ID video (11 karakter) */
    if (/^[A-Za-z0-9_-]{11}$/.test(u)) return "https://www.youtube.com/embed/" + u + "?rel=0";
    /* ID YouTube: watch?v= (urutan parameter apa pun), youtu.be, /embed/,
       /shorts/, /live/, /v/, dan youtube-nocookie.com */
    var m = u.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/|v\/))([A-Za-z0-9_-]{11})/i);
    if (m) {
      var out = "https://www.youtube.com/embed/" + m[1] + "?rel=0";
      /* terjemahkan waktu mulai: ?t= / &start= — detik murni (90)
         atau berformat gabungan (1h5m30s / 1m30s / 2h) */
      var t = u.match(/[?&](?:t|start)=([0-9hms]+)(?=[&#]|$)/i);
      if (t) {
        var tok = t[1].toLowerCase(), sec = 0;
        if (/^\d+$/.test(tok)) {
          sec = parseInt(tok, 10);
        } else if (/^(\d+h)?(\d+m)?(\d+s)?$/.test(tok)) {
          sec = tok.match(/\d+[hms]/g).reduce(function (acc, part) {
            var n = parseInt(part, 10);
            if (part.charAt(part.length - 1) === "h") return acc + n * 3600;
            if (part.charAt(part.length - 1) === "m") return acc + n * 60;
            return acc + n;
          }, 0);
        }
        if (sec > 0) out += "&start=" + sec;
      }
      return out;
    }
    /* Playlist YouTube tanpa video spesifik */
    var list = u.match(/[?&]list=([A-Za-z0-9_-]+)/i);
    if (list && /youtube/i.test(u)) return "https://www.youtube.com/embed/videoseries?list=" + list[1];
    /* Vimeo */
    m = u.match(/vimeo\.com\/(?:video\/)?(\d{6,})/i);
    if (m) return "https://player.vimeo.com/video/" + m[1];
    /* Google Drive */
    m = u.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/i);
    if (m) return "https://drive.google.com/file/d/" + m[1] + "/preview";
    /* Sudah berbentuk URL embed dari layanan lain — biarkan */
    if (/^https:\/\/.*(\/embed[\/?]|player\.)/i.test(u)) return u;
    return null;
  }
  function priceInfo(app) {
    var t = app.pricing_type;
    if (t === "gratis") return { main: "Gratis", small: "tanpa biaya" };
    if (t === "sekali_bayar") return { main: fmtRupiah(app.price), small: "sekali bayar" };
    if (t === "langganan") return { main: fmtRupiah(app.price), small: "per bulan" };
    return { main: "Konsultasi", small: "hubungi kami" };
  }
  function waBase() {
    var num = (state.settings && state.settings.whatsapp) || CFG.DEFAULT_WHATSAPP || "6281234567890";
    return "https://wa.me/" + String(num).replace(/\D/g, "");
  }
  function waLink(msg) { return waBase() + "?text=" + encodeURIComponent(msg); }
  function waAppMsg(name) {
    return "Halo " + (state.settings.site_name || "Aplikasiku.nd") + ", saya tertarik dengan aplikasi " + name +
      ". Saya ingin mendapatkan informasi lebih lanjut mengenai fitur, demo, dan harga aplikasi tersebut.";
  }
  function detailHref(slug) { return "detail.html?id=" + encodeURIComponent(slug); }
  function thumbFallback(app) {
    return app && app.thumbnail_url ? app.thumbnail_url : "assets/img/thumbs/website-custom.svg";
  }
  function imgTag(src, alt, cls) {
    var safe = src && /^(https?:|data:|assets\/)/.test(src) ? src : thumbFallback({ thumbnail_url: null });
    return '<img src="' + esc(safe) + '" alt="' + esc(alt) + '" class="' + (cls || "") + '" loading="lazy" decoding="async" ' +
      'onerror="this.onerror=null;this.src=\'assets/img/thumbs/website-custom.svg\'">';
  }

  /* =================== Komponen kartu aplikasi =================== */
  function badgeStatus(status) {
    return '<span class="badge badge--' + statusClass(status) + ' badge--dot">' + esc(status) + "</span>";
  }
  function appCardHTML(app, opts) {
    opts = opts || {};
    var feat = (app.features || []).slice(0, 3).map(function (f) {
      return '<li><i class="fa-solid fa-circle-check"></i>' + esc(f) + "</li>";
    }).join("");
    var extra = (app.features || []).length > 3 ? '<span class="app-card__more">+' + ((app.features || []).length - 3) + " fitur lainnya</span>" : "";
    var p = priceInfo(app);
    /* Prioritas tombol Demo: 1) demo index.html terpasang (viewer internal),
       2) tautan demo eksternal, 3) fallback WhatsApp */
    var demoHref = app.has_demo
      ? '<a class="btn btn--outline btn--sm" href="demo.html?app=' + encodeURIComponent(app.id) + '" title="Coba demo (file index.html) di halaman viewer"><i class="fa-solid fa-flask"></i>Demo</a>'
      : (app.demo_url
        ? '<a class="btn btn--outline btn--sm" href="' + esc(app.demo_url) + '" target="_blank" rel="noopener"><i class="fa-solid fa-play"></i>Demo</a>'
        : '<a class="btn btn--outline btn--sm" href="' + waLink(waAppMsg(app.name)) + '" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i>Demo</a>');
    return '<article class="app-card reveal in">' +
      '<div class="app-card__media">' +
        '<a href="' + detailHref(app.slug) + '">' + imgTag(app.thumbnail_url, "Thumbnail aplikasi " + app.name) + "</a>" +
        badgeStatus(app.status) +
        (app.category ? '<span class="badge badge--cat">' + esc(app.category.name.split("(")[0].trim()) + "</span>" : "") +
        (app.demo ? '<span class="badge badge--demo"><i class="fa-solid fa-flask"></i>Contoh</span>' : "") +
      "</div>" +
      '<div class="app-card__body">' +
        '<h3 class="app-card__title"><a href="' + detailHref(app.slug) + '">' + esc(app.name) + "</a></h3>" +
        '<p class="app-card__desc">' + esc(app.short_description) + "</p>" +
        '<ul class="app-card__features">' + feat + "</ul>" + extra +
        '<div class="app-card__meta"><div class="app-card__price">' + p.main + "<small>" + p.small + "</small></div></div>" +
        '<div class="app-card__actions">' +
          '<a class="btn btn--primary btn--sm" href="' + detailHref(app.slug) + '"><i class="fa-solid fa-arrow-up-right-from-square"></i>Detail</a>' +
          demoHref +
          '<a class="btn btn--navy btn--sm" href="kontak.html?app=' + encodeURIComponent(app.slug) + '"><i class="fa-solid fa-cart-shopping"></i>Pesan</a>' +
        "</div>" +
      "</div></article>";
  }
  function skeletonCards(n) {
    var out = "";
    for (var i = 0; i < n; i++) {
      out += '<div class="app-card sk-card"><div class="skeleton sk-card__media"></div>' +
        '<div class="sk-card__body"><i style="width:60%"></i><i style="width:95%"></i><i style="width:85%"></i><i style="width:40%"></i></div></div>';
    }
    return out;
  }
  function emptyStateHTML(icon, title, desc, action) {
    return '<div class="empty-state"><i class="fa-solid ' + icon + '"></i><h3>' + esc(title) + "</h3><p>" + esc(desc) + "</p>" + (action || "") + "</div>";
  }

  /* =================== Toast =================== */
  function toast(type, title, msg, ms) {
    var wrap = document.querySelector(".toast-wrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "toast-wrap";
      /* Aksesibilitas: pembaca layar membacakan toast secara otomatis (A11Y-001) */
      wrap.setAttribute("aria-live", "polite");
      wrap.setAttribute("role", "status");
      document.body.appendChild(wrap);
    }
    var icons = { success: "fa-circle-check", error: "fa-circle-xmark", info: "fa-circle-info", warning: "fa-triangle-exclamation" };
    var el = document.createElement("div");
    el.className = "toast toast--" + type;
    el.innerHTML = '<i class="fa-solid ' + (icons[type] || icons.info) + '"></i><div><strong>' + esc(title) + "</strong>" + (msg ? "<span>" + esc(msg) + "</span>" : "") + "</div>";
    wrap.appendChild(el);
    setTimeout(function () { el.classList.add("is-out"); setTimeout(function () { el.remove(); }, 320); }, ms || 4200);
  }

  /* =================== Modal konfirmasi =================== */
  function confirmModal(opts) {
    return new Promise(function (resolve) {
      var ov = document.createElement("div");
      ov.className = "modal-overlay is-open";
      ov.innerHTML = '<div class="modal modal--sm" role="dialog" aria-modal="true" aria-labelledby="apnd-modal-title">' +
        '<div class="modal__head"><h3 id="apnd-modal-title">' + esc(opts.title || "Konfirmasi") + '</h3>' +
        '<button class="modal__close" aria-label="Tutup"><i class="fa-solid fa-xmark"></i></button></div>' +
        '<div class="modal__body"><p>' + esc(opts.message || "Lanjutkan?") + "</p></div>" +
        '<div class="modal__foot">' +
          '<button class="btn btn--outline" data-act="no">' + esc(opts.noLabel || "Batal") + "</button>" +
          '<button class="btn ' + (opts.danger ? "btn--danger" : "btn--primary") + '" data-act="yes">' + esc(opts.yesLabel || "Ya, lanjutkan") + "</button>" +
        "</div></div>";
      document.body.appendChild(ov);
      function close(v) {
        document.removeEventListener("keydown", onKey);
        ov.remove(); resolve(v);
      }
      /* Aksesibilitas: tombol utama mendapat fokus saat modal terbuka dan
         tombol Esc menutup modal (sama seperti klik Batal). (A11Y-002) */
      var yesBtn = ov.querySelector('[data-act="yes"]');
      if (yesBtn) yesBtn.focus();
      function onKey(e) {
        if (e.key === "Escape") { e.preventDefault(); close(false); }
        else if (e.key === "Tab" && ov) {
          /* jebakan fokus sederhana di dalam dialog */
          var f = ov.querySelectorAll("button");
          if (!f.length) return;
          var first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }
      document.addEventListener("keydown", onKey);
      ov.addEventListener("click", function (e) {
        if (e.target === ov) close(false);
        var b = e.target.closest("[data-act],.modal__close");
        if (!b) return;
        if (b.dataset.act === "yes") close(true); else close(false);
      });
    });
  }

  /* =================== Tema warna & identitas brand (v1.1) ===================
     Warna utama, logo, favicon, dsb. dikelola dari Admin > Pengaturan.
     Warna diaplikasikan lewat CSS variables sehingga seluruh halaman
     (termasuk tombol, gradasi, fokus, bayangan) ikut berubah. */
  function hexToRgb(hex) {
    hex = String(hex || "").trim().replace("#", "");
    if (/^[0-9a-f]{3}$/i.test(hex)) hex = hex.replace(/./g, "$&$&");
    if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
    var n = parseInt(hex, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(hex, target, t) {
    var a = hexToRgb(hex), b = hexToRgb(target);
    if (!a || !b) return null;
    return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * t) + "," + Math.round(a[1] + (b[1] - a[1]) * t) + "," + Math.round(a[2] + (b[2] - a[2]) * t) + ")";
  }
  function applyTheme(settings) {
    var s = settings || {};
    var p = s.theme_primary;
    if (!p || !hexToRgb(p)) return;
    var d = (s.theme_primary_dark && hexToRgb(s.theme_primary_dark)) ? s.theme_primary_dark : mix(p, "#000000", 0.24);
    var r = document.documentElement.style;
    r.setProperty("--blue", p);
    r.setProperty("--blue-dark", d);
    r.setProperty("--blue-soft", mix(p, "#ffffff", 0.9));
    r.setProperty("--blue-light", mix(p, "#ffffff", 0.34));
    r.setProperty("--blue-rgb", hexToRgb(p).join(","));
  }
  function applyIdentity(settings) {
    var s = settings || {};
    /* gantiLogo: pakai URL pengaturan bila ada, selain itu kembali ke src bawaan
       (src asli disimpan di data-orig agar pengosongan logo benar-benar memulihkan). */
    function gantiLogo(sel, url) {
      document.querySelectorAll(sel).forEach(function (img) {
        if (!img.dataset.orig) img.dataset.orig = img.getAttribute("src");
        if (url) img.src = url; else img.src = img.dataset.orig;
      });
    }
    gantiLogo("img[data-brand-logo]", s.logo_url);
    gantiLogo("img[data-brand-logo-light]", s.logo_light_url);
    gantiLogo("img[data-brand-logo-admin]", s.logo_url);
    if (s.favicon_url) {
      var fav = document.querySelector('link[rel="icon"]');
      if (fav) fav.href = s.favicon_url;
    }
    if (s.og_image_url) {
      document.querySelectorAll('meta[property="og:image"]').forEach(function (m) { m.setAttribute("content", s.og_image_url); });
    }
    if (s.site_url) {
      var ogUrl = document.querySelector('meta[property="og:url"]');
      if (ogUrl) ogUrl.setAttribute("content", s.site_url);
      var canonical = document.querySelector('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement("link");
        canonical.rel = "canonical";
        document.head.appendChild(canonical);
      }
      canonical.href = s.site_url + location.pathname.replace(/^\//, "");
    }
    if (s.theme_navbar === "dark") document.body.classList.add("theme-navbar-dark");
    document.querySelectorAll("[data-footer-note]").forEach(function (el) { el.textContent = s.footer_note || "Kerja Jadi Lebih Mudah."; });
    document.querySelectorAll("[data-brand-logo-admin]").forEach(function (img) { img.src = s.logo_url || img.getAttribute("src"); });
  }

  /* =================== Apply settings ke UI global =================== */
  function applyGlobalUI() {
    var s = state.settings;
    document.querySelectorAll("[data-brand-name]").forEach(function (el) {
      el.innerHTML = esc(s.site_name || "Aplikasiku").replace(/\.(nd|ND)$/, "") + "<b>" + esc((s.site_name || "aplikasiku.nd").slice(-3).startsWith(".") ? "." + (s.site_name || "").split(".").pop() : "") + "</b>";
    });
    document.querySelectorAll("[data-set-wa]").forEach(function (el) { el.href = waLink("Halo " + (s.site_name || "Aplikasiku.nd") + ", saya ingin berkonsultasi mengenai kebutuhan aplikasi digital."); });
    document.querySelectorAll("[data-set-email]").forEach(function (el) { el.textContent = s.email || "-"; el.href = "mailto:" + (s.email || ""); });
    document.querySelectorAll("[data-set-hours]").forEach(function (el) { el.textContent = s.operational_hours || "-"; });
    document.querySelectorAll("[data-set-address]").forEach(function (el) { el.textContent = s.address || "-"; });
    document.querySelectorAll("[data-set-tagline]").forEach(function (el) { el.textContent = s.tagline || "Kerja Jadi Lebih Mudah"; });
    var soc = { instagram: s.instagram, facebook: s.facebook, tiktok: s.tiktok, youtube: s.youtube, linkedin: s.linkedin };
    document.querySelectorAll("[data-social]").forEach(function (a) {
      var key = a.dataset.social;
      if (soc[key]) { a.href = soc[key]; a.target = "_blank"; a.rel = "noopener"; }
    });
    document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
    applyTheme(s);
    applyIdentity(s);
    if (MODE === "demo" && !document.body.classList.contains("hide-demo-pill")) showDemoPill();
    /* SEO: hanya beranda yang memakai judul SEO global. Halaman lain
       (katalog, layanan, kontak, dll.) memakai judul spesifik miliknya
       masing-masing — judul identik di semua halaman merusak SEO. (SEO-001) */
    if (document.body.dataset.page === "home" && s.seo_title) document.title = s.seo_title;
  }
  function showDemoPill() {
    var pill = document.createElement("a");
    pill.className = "badge badge--demo";
    pill.style.cssText = "position:fixed;left:18px;bottom:20px;z-index:870;cursor:pointer;box-shadow:var(--sh-md)";
    pill.innerHTML = '<i class="fa-solid fa-flask"></i> Mode Demo';
    pill.title = "Klik untuk penjelasan Mode Demo";
    pill.href = "docs/PANDUAN-LENGKAP.md";
    pill.addEventListener("click", function (e) {
      e.preventDefault();
      toast("info", "Mode Demo aktif", "Data contoh disimpan di browser Anda. Hubungkan Supabase melalui js/config.js untuk data nyata (lihat docs/PANDUAN-LENGKAP.md).", 7000);
    });
    document.body.appendChild(pill);
  }
  function applySEO(app) {
    if (app) {
      document.title = app.name + " — " + (state.settings.site_name || "Aplikasiku.nd");
      var md = document.querySelector('meta[name="description"]');
      if (md) md.setAttribute("content", app.short_description || "");
    }
  }

  /* =================== Inisialisasi umum =================== */
  function initNavbar() {
    var nav = document.querySelector(".navbar");
    var burger = document.querySelector(".navbar__toggle");
    var menu = document.querySelector(".mobile-menu");
    var onScroll = function () { nav && nav.classList.toggle("is-scrolled", window.scrollY > 10); };
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
    if (burger && menu) {
      burger.addEventListener("click", function () {
        var open = menu.classList.toggle("is-open");
        burger.innerHTML = open ? '<i class="fa-solid fa-xmark"></i>' : '<i class="fa-solid fa-bars"></i>';
      });
      menu.querySelectorAll("a").forEach(function (a) {
        a.addEventListener("click", function () { menu.classList.remove("is-open"); burger.innerHTML = '<i class="fa-solid fa-bars"></i>'; });
      });
    }
    var page = document.body.dataset.page;
    document.querySelectorAll("[data-nav]").forEach(function (a) {
      if (a.dataset.nav === page) { a.classList.add("is-active"); a.setAttribute("aria-current", "page"); }
    });
  }
  function initReveal() {
    var els = document.querySelectorAll(".reveal");
    if (!els.length) return;
    var reduce = false;
    try { reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { /* abaikan */ }
    if (!("IntersectionObserver" in window) || reduce) {
      els.forEach(function (e) { e.classList.add("in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: 0.12 });
    els.forEach(function (e) { io.observe(e); });
    /* Jaring pengaman (UX-001): bila observer tidak pernah bekerja sama
       sekali pun (elemen paling atas pun tak pernah muncul — mis. bug
       peramban, ekstensi pemblokir), tampilkan SEMUA konten setelah 3
       detik agar tidak ada bagian halaman yang hilang. Bila observer
       normal, pemeriksaan ini NET — animasi scroll tetap berjalan. */
    setTimeout(function () {
      if (!document.querySelector(".reveal.in")) els.forEach(function (e) { e.classList.add("in"); });
    }, 3000);
    /* Cetak / penyimpanan PDF: seluruh halaman harus tampil penuh,
       bukan hanya bagian yang pernah ter-gulir. (PERF-002) */
    window.addEventListener("beforeprint", function () {
      els.forEach(function (e) { e.classList.add("in"); });
    });
  }
  function initCountUp() {
    var els = document.querySelectorAll("[data-count]");
    if (!els.length) return;
    var run = function (el) {
      var target = parseInt(el.dataset.count || "0", 10);
      var dur = 1300, t0 = null;
      function step(t) {
        if (!t0) t0 = t;
        var p = Math.min((t - t0) / dur, 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))).toLocaleString("id-ID");
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    };
    if (!("IntersectionObserver" in window)) { els.forEach(run); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { run(en.target); io.unobserve(en.target); } });
    }, { threshold: 0.4 });
    els.forEach(function (e) { io.observe(e); });
  }
  function initFaqAccordion(container) {
    (container || document).querySelectorAll(".faq-item").forEach(function (item) {
      var q = item.querySelector(".faq-item__q");
      if (!q || q.dataset.bound) return;
      q.dataset.bound = "1";
      q.addEventListener("click", function () {
        var open = item.classList.contains("is-open");
        (container || document).querySelectorAll(".faq-item.is-open").forEach(function (o) {
          o.classList.remove("is-open"); var a = o.querySelector(".faq-item__a"); if (a) a.style.maxHeight = null;
        });
        if (!open) {
          item.classList.add("is-open");
          var a = item.querySelector(".faq-item__a");
          if (a) a.style.maxHeight = a.scrollHeight + "px";
        }
      });
    });
  }
  function renderFaqList(list, mount) {
    if (!mount) return;
    if (!list.length) { mount.innerHTML = emptyStateHTML("fa-circle-question", "Belum ada FAQ", "Daftar tanya jawab akan tampil di sini."); return; }
    mount.innerHTML = list.map(function (f) {
      return '<div class="faq-item"><button class="faq-item__q" type="button"><span>' + esc(f.question) + '</span><i class="fa-solid fa-plus"></i></button>' +
        '<div class="faq-item__a"><p>' + esc(f.answer) + "</p></div></div>";
    }).join("");
    initFaqAccordion(mount);
  }

  /* =================== Alat file demo (dipakai detail & viewer) =================== */
  function triggerDownload(content, fileName) {
    var blob = new Blob([content], { type: "text/html;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = fileName || "index.html";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }
  /* Jaring pengaman: bila penyimpanan tetap diblokir (sandbox tanpa
     allow-same-origin, peramban sangat ketat, dsb.), sisipkan shim
     localStorage/sessionStorage berbasis RAM sebelum skrip demo pertama
     dijalankan. Bila penyimpanan normal, probe lulus dan shim INERT —
     tidak ada efek samping apa pun. */
  function storageFallbackHTML() {
    return '<script data-apnd-fallback>(function(){' +
      'function mkStore(){var m={};return{getItem:function(k){k=String(k);return Object.prototype.hasOwnProperty.call(m,k)?m[k]:null;},' +
      'setItem:function(k,v){m[String(k)]=String(v);},removeItem:function(k){delete m[String(k)];},clear:function(){m={};},' +
      'key:function(i){return Object.keys(m)[i]||null;},get length(){return Object.keys(m).length;}};}' +
      'var broken=false;try{window.localStorage.setItem("__apnd_probe","1");window.localStorage.removeItem("__apnd_probe");}catch(e){broken=true;}' +
      'if(!broken)return;' +
      'function patch(name){var store=null;try{Object.defineProperty(window,name,{configurable:true,get:function(){if(!store)store=mkStore();return store;}});}catch(e){}}' +
      'patch("localStorage");patch("sessionStorage");' +
      'try{Object.defineProperty(navigator,"locks",{configurable:true,value:{request:function(){return Promise.resolve();},query:function(){return Promise.resolve({locks:[],pending:[]});}}});}catch(e){}' +
    '})();<\/script>';
  }
  function injectStorageFallback(html) {
    var shim = storageFallbackHTML();
    var out = String(html || "");
    if (/<head[^>]*>/i.test(out)) return out.replace(/<head[^>]*>/i, function (m) { return m + shim; });
    if (/<html[^>]*>/i.test(out)) return out.replace(/<html[^>]*>/i, function (m) { return m + shim; });
    return shim + out;
  }
  APND.demoTools = {
    triggerDownload: triggerDownload,
    injectStorageFallback: injectStorageFallback
  };

  /* =================== Analitik & pemantau error (v1.12) ===================
     Skrip hanya dimuat bila kunci di js/config.js diisi (ANALYTICS_SRC /
     SENTRY_DSN). Tanpa konfigurasi, tidak ada permintaan jaringan apa pun
     — halaman tetap secepat dan sebersih semula. */
  function initExternalMonitors() {
    var CFG = window.APLIKASIKU_CONFIG || {};
    try {
      if (CFG.ANALYTICS_SRC && !document.getElementById("apknd-analytics")) {
        var a = document.createElement("script");
        a.id = "apknd-analytics";
        a.async = true; a.defer = true;
        a.src = CFG.ANALYTICS_SRC;
        if (CFG.ANALYTICS_WEBSITE_ID) a.setAttribute("data-website-id", CFG.ANALYTICS_WEBSITE_ID);
        document.head.appendChild(a);
      }
      if (CFG.SENTRY_DSN && !window.Sentry && !document.getElementById("apknd-sentry")) {
        var s = document.createElement("script");
        s.id = "apknd-sentry";
        s.src = "https://cdn.jsdelivr.net/npm/@sentry/browser@8/bundle/sentry.min.js";
        s.onload = function () {
          try {
            window.Sentry.init({
              dsn: CFG.SENTRY_DSN,
              release: "aplikasikund@" + (CFG.APP_VERSION || "1.12.1"),
              environment: (window.APLIKASIKU_MODE === "supabase") ? "production" : "demo"
            });
          } catch (e) { /* abaikan */ }
        };
        document.head.appendChild(s);
      }
    } catch (e) { /* monitoring tidak boleh pernah mengganggu halaman */ }
  }
  initExternalMonitors();

  /* =================== Ekspor namespace eksplisit =================== */
  var ui = {
    esc: esc, fmtRupiah: fmtRupiah, fmtDate: fmtDate, qs: qs, pathSlug: pathSlug, statusClass: statusClass,
    priceInfo: priceInfo, waBase: waBase, waLink: waLink, waAppMsg: waAppMsg, detailHref: detailHref,
    imgTag: imgTag, badgeStatus: badgeStatus, appCardHTML: appCardHTML, skeletonCards: skeletonCards,
    emptyStateHTML: emptyStateHTML, toast: toast, confirmModal: confirmModal,
    applyGlobalUI: applyGlobalUI, initNavbar: initNavbar, initReveal: initReveal, initCountUp: initCountUp,
    initFaqAccordion: initFaqAccordion, renderFaqList: renderFaqList, applySEO: applySEO, state: state,
    applyTheme: applyTheme, applyIdentity: applyIdentity, hexToRgb: hexToRgb, mixColor: mix,
    embedVideoUrl: embedVideoUrl
  };
  APND.ui = ui;
  /* Alias kompatibilitas (dulu satu-satunya cara lintas-IIFE; kini hanya alias) */
  window.__UI = ui;
})();

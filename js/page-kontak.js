/* ============================================================
   APLIKASIKU.ND — js/page-kontak.js (v1.12)
   Logika halaman kontak: pilihan jenis aplikasi, konteks pemesanan,
   validasi + pengiriman formulir (persetujuan PDP + anti-spam:
   honeypot & Cloudflare Turnstile), FAQ, dan FORMULIR TESTIMONI
   publik (v1.12 — masuk sebagai "menunggu moderasi").
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.ui) return;
  var UI = APND.ui;
  var DB = window.DB;
  var state = APND.state;
  var CFG = window.APLIKASIKU_CONFIG || {};
  var TS_KEY = CFG.TURNSTILE_SITE_KEY || "";

  /* ---------- Turnstile (opsional) ----------
     Widget hanya dimuat bila TURNSTILE_SITE_KEY di config.js terisi,
     sehingga situs tanpa Turnstile tetap bersih tanpa error console. */
  function initTurnstile() {
    if (!TS_KEY) return;
    var wrap = document.getElementById("ts-wrap");
    if (!wrap) return;
    wrap.style.display = "block";
    var s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true; s.defer = true;
    s.onload = function () {
      if (window.turnstile && !window.__tsRendered) {
        window.__tsRendered = true;
        window.turnstile.render("#ts-widget", { sitekey: TS_KEY, theme: "light" });
      }
    };
    document.head.appendChild(s);
  }
  function tsToken() {
    try { return (window.turnstile && window.turnstile.getResponse()) || ""; }
    catch (e) { return ""; }
  }
  function tsReset() {
    try { if (window.turnstile) window.turnstile.reset(); } catch (e) { /* abaikan */ }
  }

  function initTestiForm() {
    var form = document.getElementById("testi-form");
    if (!form) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; };
      var data = {
        customer_name: v("tf-nama"),
        organization: v("tf-org"),
        content: v("tf-content"),
        rating: Number(v("tf-rating")) || 5
      };
      if (data.customer_name.length < 2 || data.customer_name.length > 80) return UI.toast("error", "Nama belum lengkap", "Isi nama Anda 2-80 karakter.");
      if (data.content.length < 10 || data.content.length > 600) return UI.toast("error", "Isi testimoni belum pas", "Tulis pengalaman Anda 10-600 karakter.");
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Mengirim...';
      DB.submitTestimonial(data).then(function () {
        form.style.display = "none";
        document.getElementById("testi-success").style.display = "block";
        UI.toast("success", "Testimoni terkirim", "Menunggu persetujuan tim sebelum tampil di website.");
      }).catch(function (err) {
        UI.toast("error", "Gagal mengirim testimoni", String((err && err.message) || err));
        btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-star"></i> Kirim Testimoni';
      });
    });
  }

  function initKontak() {
    initTurnstile();
    initTestiForm();
    var form = document.getElementById("inq-form");
    var sel = document.getElementById("f-jenis");
    var faqMount = document.getElementById("faq-list");
    DB.getCategories().then(function (cats) {
      cats.forEach(function (c) {
        var o = document.createElement("option");
        o.value = "cat:" + c.slug; o.textContent = c.name;
        sel.appendChild(o);
      });
      var o = document.createElement("option");
      o.value = "custom"; o.textContent = "Aplikasi Custom / Lainnya";
      sel.appendChild(o);
      var appSlug = UI.qs("app");
      if (appSlug) {
        DB.getApplication(appSlug).then(function (app) {
          if (!app) return;
          sel.value = "cat:" + (app.category ? app.category.slug : "");
          var box = document.getElementById("app-context");
          box.style.display = "flex";
          box.innerHTML = '<i class="fa-solid fa-box-open"></i><span>Anda memesan aplikasi: <b>' + UI.esc(app.name) + "</b>. Lengkapi detail kebutuhan Anda di bawah.</span>";
          document.getElementById("f-application-id").value = app.id;
          document.getElementById("f-application-name").value = app.name;
          var f = document.getElementById("f-deskripsi");
          if (f && !f.value) f.value = "Saya tertarik dengan aplikasi " + app.name + ". ";
        });
      }
      var layanan = UI.qs("layanan");
      if (layanan) {
        var box = document.getElementById("app-context");
        box.style.display = "flex";
        box.innerHTML = '<i class="fa-solid fa-gears"></i><span>Layanan yang diminati: <b>' + UI.esc(layanan) + "</b>.</span>";
        document.getElementById("f-deskripsi").value = "Saya tertarik dengan layanan " + layanan + ". ";
      }
    });
    DB.getFaqs(true).then(function (list) { UI.renderFaqList(list, faqMount); });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      /* --- Anti-spam 1: honeypot — bot yang mengisi kolom tersembunyi
         "website" dianggap spam: tampilkan sukses palsu TANPA menyimpan. --- */
      var hp = document.getElementById("f-website");
      if (hp && hp.value) {
        form.style.display = "none";
        document.getElementById("inq-success").style.display = "block";
        return;
      }
      var v = function (id) { return document.getElementById(id).value.trim(); };
      var data = {
        full_name: v("f-nama"), organization: v("f-lembaga"), whatsapp: v("f-wa").replace(/\D/g, ""),
        email: v("f-email"), description: v("f-deskripsi"), desired_features: v("f-fitur"),
        budget: v("f-budget"), target_date: v("f-target") || null,
        application_id: v("f-application-id") || null,
        inquiry_type: sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].text : "Konsultasi",
        /* Anti-spam: token Turnstile (dicek ulang DI SERVER oleh Edge
           Function) + nilai honeypot (selalu kosong bagi manusia). */
        turnstile_token: tsToken(),
        website: v("f-website")
      };
      if (!data.full_name || data.full_name.length < 3) return UI.toast("error", "Nama belum lengkap", "Isi nama lengkap minimal 3 karakter.");
      if (data.whatsapp.length < 9 || data.whatsapp.length > 16) return UI.toast("error", "Nomor WhatsApp tidak valid", "Gunakan format 08xx atau 628xx.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) return UI.toast("error", "Email tidak valid", "Periksa kembali alamat email Anda.");
      if (!data.description || data.description.length < 10) return UI.toast("error", "Deskripsi terlalu singkat", "Ceritakan kebutuhan Anda minimal 10 karakter.");
      /* Persetujuan Kebijakan Privasi (PDP-001) — form memakai novalidate,
         sehingga wajib divalidasi manual di sini. */
      var consent = document.getElementById("f-consent");
      if (consent && !consent.checked) return UI.toast("error", "Persetujuan diperlukan", "Centang kotak persetujuan Kebijakan Privasi sebelum mengirim.");
      /* --- Anti-spam 2: Cloudflare Turnstile (bila dikonfigurasi) --- */
      if (TS_KEY && !tsToken()) {
        return UI.toast("error", "Verifikasi keamanan belum selesai",
          "Tunggu kotak verifikasi Cloudflare selesai, lalu kirim lagi.");
      }
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Mengirim...';
      DB.createInquiry(data).then(function () {
        var waMsg = "Halo " + (state.settings.site_name || "Aplikasiku.nd") + ", saya " + data.full_name +
          (data.organization ? " dari " + data.organization : "") + ".%0A%0A" +
          "Kebutuhan aplikasi: " + data.inquiry_type + "%0A" +
          "Deskripsi: " + data.description + "%0A" +
          (data.desired_features ? "Fitur diinginkan: " + data.desired_features + "%0A" : "") +
          (data.budget ? "Estimasi anggaran: " + data.budget + "%0A" : "") +
          (data.target_date ? "Target selesai: " + data.target_date + "%0A" : "");
        document.getElementById("wa-continue").href = UI.waBase() + "?text=" + waMsg;
        form.style.display = "none";
        document.getElementById("inq-success").style.display = "block";
        UI.toast("success", "Permintaan terkirim", "Tim kami akan menghubungi Anda segera. Data tersimpan di dashboard admin.");
        form.reset();
        tsReset();
        btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Kirim Permintaan';
      }).catch(function (err) {
        UI.toast("error", "Gagal mengirim", String(err.message || err));
        tsReset();
        btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Kirim Permintaan';
      });
    });
  }

  APND.pages.kontak = initKontak;
})();

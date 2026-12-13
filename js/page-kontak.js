/* ============================================================
   APLIKASIKU.ND — js/page-kontak.js (v1.5)
   Logika halaman kontak: pilihan jenis aplikasi, konteks pemesanan,
   validasi + pengiriman formulir (dengan persetujuan PDP), FAQ.
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.ui) return;
  var UI = APND.ui;
  var DB = window.DB;
  var state = APND.state;

  function initKontak() {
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
      var v = function (id) { return document.getElementById(id).value.trim(); };
      var data = {
        full_name: v("f-nama"), organization: v("f-lembaga"), whatsapp: v("f-wa").replace(/\D/g, ""),
        email: v("f-email"), description: v("f-deskripsi"), desired_features: v("f-fitur"),
        budget: v("f-budget"), target_date: v("f-target") || null,
        application_id: v("f-application-id") || null,
        inquiry_type: sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].text : "Konsultasi"
      };
      if (!data.full_name || data.full_name.length < 3) return UI.toast("error", "Nama belum lengkap", "Isi nama lengkap minimal 3 karakter.");
      if (data.whatsapp.length < 9 || data.whatsapp.length > 16) return UI.toast("error", "Nomor WhatsApp tidak valid", "Gunakan format 08xx atau 628xx.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) return UI.toast("error", "Email tidak valid", "Periksa kembali alamat email Anda.");
      if (!data.description || data.description.length < 10) return UI.toast("error", "Deskripsi terlalu singkat", "Ceritakan kebutuhan Anda minimal 10 karakter.");
      /* Persetujuan Kebijakan Privasi (PDP-001) — form memakai novalidate,
         sehingga wajib divalidasi manual di sini. */
      var consent = document.getElementById("f-consent");
      if (consent && !consent.checked) return UI.toast("error", "Persetujuan diperlukan", "Centang kotak persetujuan Kebijakan Privasi sebelum mengirim.");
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
        btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Kirim Permintaan';
      }).catch(function (err) {
        UI.toast("error", "Gagal mengirim", String(err.message || err));
        btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Kirim Permintaan';
      });
    });
  }

  APND.pages.kontak = initKontak;
})();

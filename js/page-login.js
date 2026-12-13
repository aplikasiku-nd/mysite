/* ============================================================
   APLIKASIKU.ND — js/page-login.js (v1.5)
   Logika halaman login admin: akun demo pada Mode Demo,
   login Supabase Auth + reset password pada mode produksi.
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.ui) return;
  var UI = APND.ui;
  var CFG = window.APLIKASIKU_CONFIG || {};
  var MODE = window.APLIKASIKU_MODE || "demo";

  function initLogin() {
    var form = document.getElementById("login-form");
    var hint = document.getElementById("demo-hint");
    if (MODE === "demo" && hint) {
      hint.style.display = "block";
      hint.innerHTML = '<b>Akun demo:</b><br>Email: ' + CFG.DEMO_ADMIN_EMAIL + "<br>Password: " + CFG.DEMO_ADMIN_PASSWORD;
    }
    UI.toast("info", "Halaman Login Admin", MODE === "demo" ? "Mode Demo aktif — gunakan akun demo di bawah." : "Masuk dengan akun admin Supabase Anda.");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = document.getElementById("l-email").value.trim();
      var pass = document.getElementById("l-pass").value;
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Memproses...';
      window.Auth.signIn(email, pass).then(function () {
        UI.toast("success", "Login berhasil", "Mengalihkan ke dashboard admin...");
        setTimeout(function () { location.href = "admin.html"; }, 500);
      }).catch(function (err) {
        UI.toast("error", "Login gagal", String(err.message || err));
        btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> Masuk';
      });
    });
    var reset = document.getElementById("l-reset");
    if (reset) reset.addEventListener("click", function (e) {
      e.preventDefault();
      if (MODE === "demo") return UI.toast("warning", "Mode Demo", "Reset password hanya tersedia pada mode Supabase.");
      var email = document.getElementById("l-email").value.trim();
      if (!email) return UI.toast("warning", "Isi email dulu", "Masukkan email Anda pada kolom email, lalu klik reset.");
      window.Auth.sendReset(email).then(function () { UI.toast("success", "Terkirim", "Tautan reset password dikirim ke email Anda."); })
        .catch(function (err) { UI.toast("error", "Gagal", String(err.message || err)); });
    });
  }

  APND.pages.login = initLogin;
})();

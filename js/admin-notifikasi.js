/* ============================================================
   APLIKASIKU.ND — js/admin-notifikasi.js (v1.10, pesan GRANT v1.11.1)
   ------------------------------------------------------------
   PUSAT NOTIFIKASI DASHBOARD:
   1. Lonceng pada bilah atas admin + badge jumlah belum dibaca.
   2. Dropdown daftar notifikasi: tandai dibaca (satu/semua),
      hapus satu, hapus yang sudah dibaca, klik untuk menuju
      seksi terkait (#/prospek, #/ringkasan, ...).
   3. Toast realtime ketika notifikasi baru tiba:
      - Mode Supabase : postgres_changes pada tabel notifications
        (dibuat oleh trigger DB — sql/notifikasi-ringkasan.sql).
      - Mode Demo     : event `storage` (perubahan dari tab lain)
        karena localStorage disinkronkan antar-tab peramban.
   4. Panel "Notifikasi Terbaru" pada Dashboard (renderPanel —
      dipanggil oleh admin-dashboard.js).

   Tipe notifikasi: inquiry (prospek baru), deal (prospek deal),
   ringkasan (ringkasan bulanan otomatis), sistem (info umum).
   ============================================================ */

(function () {
  "use strict";
  var APND = window.APND;
  if (!APND || !APND.admin || !APND.ui) return;
  var AD = APND.admin, UI = APND.ui, DB = window.DB;
  var esc = UI.esc;

  var NT = AD.notifikasi = {
    /* label & gaya per tipe — dipakai dropdown maupun panel dashboard */
    TIPE: {
      inquiry: { icon: "fa-solid fa-user-tie", cls: "a-notif__icon--inquiry" },
      deal: { icon: "fa-solid fa-handshake", cls: "a-notif__icon--deal" },
      ringkasan: { icon: "fa-solid fa-file-lines", cls: "a-notif__icon--ringkasan" },
      sistem: { icon: "fa-solid fa-circle-info", cls: "a-notif__icon--sistem" }
    }
  };

  var S = { unread: 0, items: [], open: false, err: "", lastToastId: null, bound: false };

  /* ---------- waktu relatif ("2 jam lalu") ---------- */
  function relTime(iso) {
    if (!iso) return "-";
    var d = new Date(iso);
    if (isNaN(d)) return "-";
    var s = Math.floor((Date.now() - d.getTime()) / 1000);
    if (s < 0) s = 0;
    if (s < 60) return "baru saja";
    var m = Math.floor(s / 60);
    if (m < 60) return m + " menit lalu";
    var j = Math.floor(m / 60);
    if (j < 24) return j + " jam lalu";
    var h = Math.floor(j / 24);
    if (h < 7) return h + " hari lalu";
    return UI.fmtDate(iso);
  }

  function itemIcon(n) {
    var t = NT.TIPE[n.type] || NT.TIPE.sistem;
    return '<span class="a-notif__icon ' + (t.cls || "") + '"><i class="' + esc(n.icon || t.icon) + '"></i></span>';
  }

  /* ---------- badge lonceng ---------- */
  function paintBadge() {
    var badge = document.getElementById("a-bell-badge");
    if (!badge) return;
    badge.textContent = S.unread > 99 ? "99+" : String(S.unread);
    badge.style.display = S.unread > 0 ? "inline-flex" : "none";
  }

  function bumpBell() {
    var bell = document.getElementById("a-bell");
    if (!bell) return;
    bell.classList.remove("is-bump");
    /* paksa reflow agar animasi bisa diputar ulang */
    void bell.offsetWidth;
    bell.classList.add("is-bump");
    setTimeout(function () { bell.classList.remove("is-bump"); }, 900);
  }

  /* ---------- pemuatan data ---------- */
  function refreshCount() {
    return DB.getUnreadCount().then(function (n) {
      S.unread = n || 0; S.err = ""; paintBadge();
    }).catch(function (e) {
      S.err = String((e && e.message) || e);
      paintBadge();
    });
  }

  function loadList() {
    return DB.getNotifications({ limit: 50 }).then(function (list) {
      S.items = list || [];
      if (S.lastToastId === null && S.items.length) S.lastToastId = S.items[0].id;
      paintDropdown();
      paintPanel();
    }).catch(function (e) {
      S.err = String((e && e.message) || e);
      paintDropdown();
      paintPanel();
    });
  }

  function reload() { return refreshCount().then(loadList); }

  /* ---------- toast untuk notifikasi baru (realtime) ---------- */
  function toastNewest() {
    DB.getNotifications({ limit: 1 }).then(function (list) {
      var n = (list || [])[0];
      if (!n || n.is_read || n.id === S.lastToastId) return;
      S.lastToastId = n.id;
      UI.toast("info", n.title || "Notifikasi baru", n.message || "");
      bumpBell();
      paintPanel();
    }).catch(function () { /* diam — toast bukan hal kritis */ });
  }

  /* ---------- dropdown lonceng ---------- */
  function paintDropdown() {
    var list = document.getElementById("a-notif-list");
    if (!list) return;
    if (S.err && /permission denied|42501/i.test(S.err)) {
      list.innerHTML = '<div class="a-notif__empty"><i class="fa-solid fa-key"></i>' +
        'Tabel notifikasi ada, tetapi hak akses (GRANT) belum terpasang.<br>Jalankan <code>sql/perbaikan-ringkasan.sql</code> di Supabase SQL Editor.</div>';
      return;
    }
    if (S.err && /relation|does not exist|schema/i.test(S.err)) {
      list.innerHTML = '<div class="a-notif__empty"><i class="fa-solid fa-database"></i>' +
        'Tabel notifikasi belum ada di database.<br>Jalankan <code>sql/notifikasi-ringkasan.sql</code> di Supabase SQL Editor.</div>';
      return;
    }
    if (S.err) {
      list.innerHTML = '<div class="a-notif__empty"><i class="fa-solid fa-triangle-exclamation"></i>Gagal memuat notifikasi.<br><span class="muted">' + esc(S.err) + "</span></div>";
      return;
    }
    if (!S.items.length) {
      list.innerHTML = '<div class="a-notif__empty"><i class="fa-regular fa-bell-slash"></i>Belum ada notifikasi.<br><span class="muted">Prospek baru & ringkasan bulanan akan muncul di sini.</span></div>';
      return;
    }
    list.innerHTML = S.items.map(function (n) {
      return '<div class="a-notif__item' + (n.is_read ? "" : " is-unread") + '" data-id="' + esc(n.id) + '" data-link="' + esc(n.link || "") + '" role="button" tabindex="0" title="' + (n.is_read ? "Sudah dibaca" : "Klik untuk menandai dibaca") + '">' +
        itemIcon(n) +
        '<span class="a-notif__body"><b>' + esc(n.title || "Notifikasi") + "</b><span>" + esc(n.message || "") + "</span><time>" + relTime(n.created_at) + "</time></span>" +
        (!n.is_read ? '<span class="a-notif__dot" title="Belum dibaca"></span>' : "") +
        '<button class="a-notif__del" data-del="' + esc(n.id) + '" title="Hapus notifikasi ini" aria-label="Hapus notifikasi"><i class="fa-solid fa-xmark"></i></button>' +
        "</div>";
    }).join("");
  }

  function openDropdown() {
    var dd = document.getElementById("a-notif");
    var bell = document.getElementById("a-bell");
    if (!dd || !bell) return;
    S.open = true;
    dd.classList.add("is-open");
    bell.setAttribute("aria-expanded", "true");
    loadList();
  }
  function closeDropdown() {
    var dd = document.getElementById("a-notif");
    var bell = document.getElementById("a-bell");
    if (!dd) return;
    S.open = false;
    dd.classList.remove("is-open");
    if (bell) bell.setAttribute("aria-expanded", "false");
  }
  function toggleDropdown() { S.open ? closeDropdown() : openDropdown(); }

  /* ---------- panel "Notifikasi Terbaru" pada Dashboard ---------- */
  function paintPanel() {
    var el = document.getElementById("d-notif-list");
    if (!el) return;
    if (!S.items.length) {
      el.innerHTML = '<div class="a-empty"><i class="fa-regular fa-bell"></i>' +
        (S.err ? "Notifikasi tidak dapat dimuat" : "Belum ada notifikasi") + "</div>";
      return;
    }
    el.innerHTML = S.items.slice(0, 6).map(function (n) {
      return '<li class="a-notif__row' + (n.is_read ? "" : " is-unread") + '" data-id="' + esc(n.id) + '" data-link="' + esc(n.link || "") + '" role="button" tabindex="0">' +
        itemIcon(n) +
        '<span class="a-notif__body"><b>' + esc(n.title || "Notifikasi") + "</b><span>" + esc(n.message || "") + "</span></span>" +
        "<time>" + relTime(n.created_at) + "</time>" +
        "</li>";
    }).join("") +
      (S.items.length > 6 ? '<li class="a-notif__more muted">+' + (S.items.length - 6) + ' notifikasi lain — buka lonceng di bilah atas</li>' : "");
  }

  /* Panel dashboard dipanggil admin-dashboard.js setiap render */
  NT.renderPanel = function (container) {
    if (!container) return;
    container.innerHTML = '<div class="skeleton" style="height:120px"></div>';
    loadList();
  };

  /* Buka pusat notifikasi (dipakai tombol "Lihat Semua" dashboard) */
  NT.openCenter = function () { openDropdown(); };

  NT.refresh = function () { return reload(); };

  /* ---------- klik item: tandai dibaca + menuju tautan ---------- */
  function activateItem(n) {
    var goLink = function () {
      if (!n.link) return;
      if (location.hash === n.link) return; /* sudah di seksi tujuan */
      location.hash = n.link;
    };
    closeDropdown();
    if (n.is_read) return goLink();
    DB.markNotificationRead(n.id).then(function () {
      S.unread = Math.max(0, S.unread - 1);
      paintBadge();
      return loadList();
    }).catch(function () { reload(); }).then(goLink);
  }

  /* ---------- ikat lonceng & langganan realtime ---------- */
  function bindBell() {
    if (S.bound) return;
    S.bound = true;
    var bell = document.getElementById("a-bell");
    if (bell) bell.addEventListener("click", function (e) { e.stopPropagation(); toggleDropdown(); });
    var dd = document.getElementById("a-notif");
    if (dd) {
      dd.addEventListener("click", function (e) {
        e.stopPropagation();
        var del = e.target.closest("[data-del]");
        if (del) {
          e.stopPropagation();
          DB.deleteNotification(del.dataset.del).then(function () {
            UI.toast("success", "Notifikasi dihapus");
            reload();
          }).catch(h_errToast);
          return;
        }
        var item = e.target.closest(".a-notif__item");
        if (item) {
          var n = S.items.find(function (x) { return x.id === item.dataset.id; });
          if (n) activateItem(n);
        }
      });
      dd.addEventListener("keydown", function (e) {
        if (e.key !== "Enter" && e.key !== " ") return;
        var item = e.target.closest(".a-notif__item");
        if (item) {
          e.preventDefault();
          var n = S.items.find(function (x) { return x.id === item.dataset.id; });
          if (n) activateItem(n);
        }
      });
    }
    var markall = document.getElementById("a-notif-markall");
    if (markall) markall.addEventListener("click", function () {
      DB.markAllNotificationsRead().then(function () {
        UI.toast("success", "Semua notifikasi ditandai dibaca");
        reload();
      }).catch(h_errToast);
    });
    var clear = document.getElementById("a-notif-clear");
    if (clear) clear.addEventListener("click", function () {
      var adaDibaca = S.items.some(function (n) { return n.is_read; });
      if (!adaDibaca) return UI.toast("info", "Tidak ada yang perlu dihapus", "Semua notifikasi masih berstatus belum dibaca.");
      UI.confirmModal({ title: "Hapus notifikasi dibaca?", message: "Seluruh notifikasi yang sudah dibaca akan dihapus permanen. Notifikasi belum dibaca tetap disimpan.", yesLabel: "Hapus", danger: true }).then(function (ok) {
        if (!ok) return;
        DB.deleteReadNotifications().then(function () {
          UI.toast("success", "Notifikasi dibaca dihapus");
          reload();
        }).catch(h_errToast);
      });
    });
    /* tutup dropdown saat klik di luar / tekan Esc */
    document.addEventListener("click", function (e) {
      if (S.open && dd && !dd.contains(e.target) && (!bell || !bell.contains(e.target))) closeDropdown();
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && S.open) closeDropdown(); });
  }

  function h_errToast(e) { UI.toast("error", "Terjadi kesalahan", String((e && e.message) || e)); }

  function setupLive() {
    /* Mode Supabase: langganan postgres_changes tabel notifications.
       (nama channel kini unik per langganan — lihat supabase.js v1.10) */
    var ch = DB.subscribeRealtime(["notifications"], function () {
      reload();
      toastNewest();
    }, function () { /* status: SUBSCRIBED/CHANNEL_ERROR — badge tetap benar via reload awal */ });
    if (ch) NT.__channel = ch;
    /* Mode Demo & lintas-tab: sinkron localStorage */
    window.addEventListener("storage", function (e) {
      if (!e || e.key !== "apknd_db_v1") return;
      reload();
      toastNewest();
    });
  }

  /* ---------- integrasi bootstrap admin ---------- */
  var _start = AD.start;
  AD.start = function () {
    _start();
    bindBell();
    reload();
    setupLive();
    /* segarkan label waktu relatif tiap 60 detik */
    setInterval(function () { if (S.items.length) { paintDropdown(); paintPanel(); } }, 60000);
  };
})();

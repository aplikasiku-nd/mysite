/* ============================================================
   APLIKASIKU.ND — js/supabase.js
   ------------------------------------------------------------
   OVERRIDE KONEKSI (opsional) — diisi dari dashboard Admin >
   Pengaturan Website > tab "Koneksi Supabase". Tersimpan di
   localStorage browser ini SAJA (per perangkat). Untuk produksi
   yang permanen, tetap isi js/config.js.
   ============================================================ */
(function () {
  try {
    var raw = localStorage.getItem("apknd_supabase_override");
    if (!raw) return;
    var ov = JSON.parse(raw);
    if (ov && ov.url && ov.key && /^https?:\/\/.+/i.test(ov.url)) {
      window.APLIKASIKU_CONFIG = window.APLIKASIKU_CONFIG || {};
      window.APLIKASIKU_CONFIG.SUPABASE_URL = ov.url;
      window.APLIKASIKU_CONFIG.SUPABASE_ANON_KEY = ov.key;
      window.APLIKASIKU_MODE = "supabase";
      window.__SUPABASE_OVERRIDE = true;
    }
  } catch (e) { /* abaikan — override korup */ }
})();

/* ============================================================
   APLIKASIKU.ND — js/supabase.js (lanjutan)
   ------------------------------------------------------------
   LAPISAN DATA (Data Layer) — satu API, dua backend:
   1. MODE DEMO  : data contoh + localStorage (tanpa server).
   2. MODE SUPABASE: Supabase Database + Auth + Storage sungguhan.
   Semua halaman hanya memanggil window.DB dan window.Auth —
   tidak perlu tahu backend mana yang aktif.
   ============================================================ */

(function () {
  "use strict";

  var CFG = window.APLIKASIKU_CONFIG || {};
  var MODE = window.APLIKASIKU_MODE || "demo";
  var BUCKET = CFG.STORAGE_BUCKET || "media";
  var DEFAULTS = window.DEMO_SETTINGS || {};
  /* Kunci yang nilainya boleh kosong: bila kosong -> pakai bawaan */
  var EMPTY_IS_DEFAULT = { logo_url: 1, logo_light_url: 1, favicon_url: 1, og_image_url: 1, theme_primary: 1, theme_primary_dark: 1, site_url: 1, linkedin: 1 };
  function mergeSettings(dbRows) {
    var out = {}; Object.keys(DEFAULTS).forEach(function (k) { out[k] = DEFAULTS[k]; });
    Object.keys(dbRows || {}).forEach(function (k) {
      var v = dbRows[k];
      if (EMPTY_IS_DEFAULT[k] && (v === null || v === "")) return;
      out[k] = v;
    });
    return out;
  }

  /* ---------- util ---------- */
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
    });
  }
  function slugify(str) {
    return String(str || "").toLowerCase().trim()
      .replace(/[^a-z0-9\u00C0-\u024F\s-]/g, "")
      .replace(/[\s_]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "item";
  }
  function delay(ms) { return new Promise(function (r) { setTimeout(r, ms || 220); }); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function mapCategoryName(list) {
    var m = {}; (list || []).forEach(function (c) { m[c.id] = c; }); return m;
  }
  function attachCat(apps, cats) {
    var m = mapCategoryName(cats);
    return apps.map(function (a) { a.category = m[a.category_id] || null; return a; });
  }

  /* ============================================================
     MODE DEMO — store di localStorage
     ============================================================ */
  var LS_KEY = "apknd_db_v1";

  function demoLoad() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) {
        var db = JSON.parse(raw);
        // migrasi ringan bila struktur lama kurang tabel
        var seed = window.DEMO_DATA || {};
        ["categories", "applications", "app_demos", "inquiries", "follow_ups", "testimonials", "faqs", "posts", "notifications", "monthly_summaries", "admins", "audit_log"].forEach(function (t) {
          if (!Array.isArray(db[t])) db[t] = clone(seed[t] || []);
        });
        /* backfill v1.12: approved testimoni & due_at follow-up lama */
        db.testimonials.forEach(function (t) { if (typeof t.approved === "undefined") t.approved = true; });
        db.follow_ups.forEach(function (f) { if (typeof f.due_at === "undefined") f.due_at = null; });
        /* backfill bendera demo untuk data lama yang belum punya has_demo */
        var seedApps = {};
        (seed.applications || []).forEach(function (a) { seedApps[a.id] = a; });
        db.applications.forEach(function (a) {
          if (typeof a.has_demo === "undefined" && seedApps[a.id]) {
            a.has_demo = !!seedApps[a.id].has_demo;
            a.demo_allow_download = !!seedApps[a.id].demo_allow_download;
          }
        });
        if (!db.website_settings || typeof db.website_settings !== "object") db.website_settings = {};
        return db;
      }
    } catch (e) { /* korup -> reseed */ }
    var fresh = {};
    var d = window.DEMO_DATA || {};
    ["categories", "applications", "app_demos", "inquiries", "follow_ups", "testimonials", "faqs", "posts", "notifications", "monthly_summaries", "admins", "audit_log"].forEach(function (t) {
      fresh[t] = clone(d[t] || []);
    });
    fresh.website_settings = {};
    (d.website_settings || []).forEach(function (s) { fresh.website_settings[s.setting_key] = s.setting_value; });
    demoSave(fresh);
    return fresh;
  }
  function demoSave(db) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(db)); }
    catch (e) { console.warn("Gagal menyimpan data demo (localStorage penuh?)", e); }
  }

  /* v1.12 — jejak audit Mode Demo (padanan trigger audit_log di
     Supabase): dicatat untuk tabel data penting, bukan notifikasi. */
  var AUDIT_TABLES = { categories: 1, applications: 1, inquiries: 1, follow_ups: 1, testimonials: 1, faqs: 1, posts: 1, website_settings: 1, admins: 1 };
  function demoLabel(row) {
    if (!row || typeof row !== "object") return "";
    return String(row.name || row.full_name || row.title || row.question || row.customer_name || row.setting_key || row.note || "").slice(0, 120);
  }
  function demoAudit(db, action, table, row, changes, actorEmail) {
    if (!AUDIT_TABLES[table]) return;
    db.audit_log = db.audit_log || [];
    db.audit_log.unshift({
      id: uuid(), at: new Date().toISOString(),
      actor_email: actorEmail || "admin@aplikasiku.nd",
      action: action, table_name: table,
      row_id: String((row && row.id) || ""), row_label: demoLabel(row),
      changes: changes || {}
    });
    /* retensi demo: simpan 300 entri terakhir */
    if (db.audit_log.length > 300) db.audit_log.length = 300;
  }

  function demoFilterApps(db, opt) {
    opt = opt || {};
    var items = clone(db.applications);
    var cats = mapCategoryName(db.categories);
    if (opt.category) items = items.filter(function (a) {
      var c = cats[a.category_id];
      return c && c.slug === opt.category;
    });
    if (opt.status) items = items.filter(function (a) { return a.status === opt.status; });
    if (opt.featuredOnly) items = items.filter(function (a) { return a.is_featured; });
    if (opt.excludeId) items = items.filter(function (a) { return a.id !== opt.excludeId; });
    if (opt.q) {
      var q = String(opt.q).toLowerCase();
      items = items.filter(function (a) {
        return (a.name || "").toLowerCase().indexOf(q) > -1 ||
          (a.short_description || "").toLowerCase().indexOf(q) > -1 ||
          (a.full_description || "").toLowerCase().indexOf(q) > -1;
      });
    }
    if (opt.sort === "popular") items.sort(function (a, b) { return (b.view_count || 0) - (a.view_count || 0); });
    else if (opt.sort === "name") items.sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
    else items.sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });
    var total = items.length;
    if (opt.offset) items = items.slice(opt.offset);
    if (opt.limit) items = items.slice(0, opt.limit);
    items.forEach(function (a) { a.category = cats[a.category_id] || null; });
    return { items: items, total: total, hasMore: opt.offset + items.length < total };
  }

  /* ---------- Notifikasi lokal Mode Demo (v1.10) ----------
     Menyuntikkan baris notifications setiap event bisnis penting:
     inquiry baru masuk & prospek berubah menjadi Deal. Pada Mode
     Supabase peran ini diambil alih trigger database (SQL). */
  function demoPushNotification(db, row) {
    var n = Object.assign({ id: uuid(), type: "sistem", title: "", message: "", link: "", icon: "fa-solid fa-bell", is_read: false, created_at: new Date().toISOString() }, row);
    if (!Array.isArray(db.notifications)) db.notifications = [];
    db.notifications.unshift(n);
    return n;
  }

  /* ---------- implementasi mode demo ---------- */
  var demoDB = {
    getSettings: function () {
      var db = demoLoad();
      return delay(60).then(function () { return mergeSettings(db.website_settings || {}); });
    },
    saveSettings: function (obj) {
      var db = demoLoad();
      var before = {};
      Object.keys(obj || {}).forEach(function (k) {
        before[k] = db.website_settings[k];
        db.website_settings[k] = String(obj[k]);
      });
      var changes = {};
      Object.keys(before).forEach(function (k) { if (before[k] !== db.website_settings[k]) changes[k] = [before[k], db.website_settings[k]]; });
      demoAudit(db, Object.keys(changes).length ? "update" : "insert", "website_settings", { id: "settings", setting_key: Object.keys(obj || {}).join(", ") }, changes);
      demoSave(db);
      return delay(80).then(function () { return true; });
    },
    getCategories: function () {
      var db = demoLoad();
      var counts = {};
      db.applications.forEach(function (a) { counts[a.category_id] = (counts[a.category_id] || 0) + 1; });
      var list = clone(db.categories).map(function (c) { c.app_count = counts[c.id] || 0; return c; });
      return delay(60).then(function () { return list; });
    },
    getApplications: function (opt) {
      var db = demoLoad();
      return delay(120).then(function () { return demoFilterApps(db, opt); });
    },
    getApplication: function (slug) {
      var db = demoLoad();
      var app = clone(db.applications.find(function (a) { return a.slug === slug; }) || null);
      if (app) app.category = mapCategoryName(db.categories)[app.category_id] || null;
      return delay(100).then(function () { return app; });
    },
    getApplicationById: function (id) {
      var db = demoLoad();
      var app = clone(db.applications.find(function (a) { return a.id === id; }) || null);
      if (app) app.category = mapCategoryName(db.categories)[app.category_id] || null;
      return delay(90).then(function () { return app; });
    },
    /* ---------- Aplikasi Demo (index.html) ---------- */
    getDemoByApp: function (appId, withContent) {
      var db = demoLoad();
      var row = db.app_demos.find(function (d) { return d.application_id === appId; }) || null;
      if (!row) return delay(60).then(function () { return null; });
      var out = clone(row);
      if (!withContent) delete out.content;
      return delay(60).then(function () { return out; });
    },
    saveDemo: function (appId, data) {
      var db = demoLoad();
      var now = new Date().toISOString();
      var row = db.app_demos.find(function (d) { return d.application_id === appId; });
      if (!row) {
        row = { id: uuid(), application_id: appId, created_at: now };
        db.app_demos.unshift(row);
      }
      row.file_name = data.file_name || "index.html";
      row.content = String(data.content || "");
      row.size_bytes = Number(data.size_bytes) || (row.content || "").length;
      row.allow_download = !!data.allow_download;
      row.updated_at = now;
      /* perbarui bendera pada applications agar daftar publik langsung tahu */
      var a = db.applications.find(function (x) { return x.id === appId; });
      if (a) { a.has_demo = true; a.demo_allow_download = row.allow_download; a.updated_at = now; }
      demoSave(db);
      var meta = clone(row); delete meta.content;
      return delay(120).then(function () { return meta; });
    },
    deleteDemo: function (appId) {
      var db = demoLoad();
      var before = db.app_demos.length;
      db.app_demos = db.app_demos.filter(function (d) { return d.application_id !== appId; });
      var a = db.applications.find(function (x) { return x.id === appId; });
      if (a) { a.has_demo = false; a.demo_allow_download = false; a.updated_at = new Date().toISOString(); }
      demoSave(db);
      return delay(80).then(function () { return db.app_demos.length < before; });
    },
    incrementView: function (id) {
      var db = demoLoad();
      var a = db.applications.find(function (x) { return x.id === id; });
      if (a) { a.view_count = (a.view_count || 0) + 1; demoSave(db); }
      return Promise.resolve();
    },
    createInquiry: function (data) {
      var db = demoLoad();
      var row = Object.assign({ id: uuid(), status: "Baru", created_at: new Date().toISOString() }, data);
      db.inquiries.unshift(row);
      /* v1.10: notifikasi otomatis untuk inquiry baru */
      demoPushNotification(db, {
        type: "inquiry", title: "Permintaan konsultasi baru",
        message: (row.full_name || "Pemohon") + (row.inquiry_type ? " — " + row.inquiry_type : ""),
        link: "#/prospek", icon: "fa-solid fa-user-tie"
      });
      demoSave(db);
      return delay(160).then(function () { return row; });
    },
    getInquiries: function () {
      var db = demoLoad();
      var apps = mapCategoryName(db.categories);
      var amap = {}; db.applications.forEach(function (a) { amap[a.id] = a.name; });
      var list = clone(db.inquiries).map(function (i) {
        i.application_name = i.application_id ? (amap[i.application_id] || "-") : (i.inquiry_type || "Custom");
        return i;
      });
      list.sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });
      return delay(100).then(function () { return list; });
    },
    updateInquiry: function (id, patch) {
      var db = demoLoad();
      var row = db.inquiries.find(function (i) { return i.id === id; });
      if (row) {
        var changes = {};
        Object.keys(patch || {}).forEach(function (k) { if (row[k] !== patch[k]) changes[k] = [row[k], patch[k]]; });
        demoAudit(db, "update", "inquiries", row, changes);
        var sebelum = row.status;
        Object.assign(row, patch);
        /* v1.10: notifikasi ketika prospek berubah menjadi Deal */
        if (patch.status === "Deal" && sebelum !== "Deal") {
          demoPushNotification(db, {
            type: "deal", title: "Prospek Deal!",
            message: (row.full_name || "Pemohon") + " resmi menjadi klien" + (row.inquiry_type ? " — " + row.inquiry_type : ""),
            link: "#/prospek", icon: "fa-solid fa-handshake"
          });
        }
      }
      demoSave(db);
      return delay(80).then(function () { return row || null; });
    },
    addFollowUp: function (data) {
      var db = demoLoad();
      var row = Object.assign({ id: uuid(), created_at: new Date().toISOString() }, data);
      db.follow_ups.push(row);
      demoAudit(db, "insert", "follow_ups", row, {});
      demoSave(db);
      return delay(80).then(function () { return row; });
    },
    getFollowUps: function (inquiryId) {
      var db = demoLoad();
      var list = clone(db.follow_ups.filter(function (f) { return f.inquiry_id === inquiryId; }));
      list.sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });
      return delay(60).then(function () { return list; });
    },
    getTestimonials: function (activeOnly) {
      var db = demoLoad();
      var list = clone(db.testimonials);
      /* v1.12: publik hanya melihat yang sudah dimoderasi (approved) */
      if (activeOnly) list = list.filter(function (t) { return t.is_active && t.approved !== false; });
      return delay(80).then(function () { return list; });
    },
    getFaqs: function (activeOnly) {
      var db = demoLoad();
      var list = clone(db.faqs);
      if (activeOnly) list = list.filter(function (f) { return f.is_active; });
      return delay(60).then(function () { return list; });
    },
    getPosts: function (opt) {
      opt = opt || {};
      var db = demoLoad();
      var list = clone(db.posts);
      if (opt.publishedOnly) list = list.filter(function (p) { return p.is_published; });
      if (opt.slug) list = list.filter(function (p) { return p.slug === opt.slug; });
      list.sort(function (a, b) { return new Date(b.published_at || b.created_at) - new Date(a.published_at || a.created_at); });
      return delay(90).then(function () { return opt.slug ? (list[0] || null) : list; });
    },
    uploadImage: function (file, folder) {
      if (!file) return Promise.reject(new Error("File tidak ada"));
      if (file.size > 400 * 1024) {
        return Promise.reject(new Error("Mode Demo mendukung gambar maksimal 400KB. Untuk upload penuh, hubungkan Supabase Storage (lihat Panduan)."));
      }
      return new Promise(function (resolve, reject) {
        var fr = new FileReader();
        fr.onload = function () { resolve(fr.result); };
        fr.onerror = reject;
        fr.readAsDataURL(file);
      });
    },
    /* generik CRUD */
    upsertRow: function (table, row) {
      var db = demoLoad();
      var now = new Date().toISOString();
      var isNew = false;
      if (!row.id) { row.id = uuid(); row.created_at = now; isNew = true; }
      row.updated_at = now;
      var i = db[table].findIndex(function (r) { return r.id === row.id; });
      var changes = {};
      if (i > -1) {
        Object.keys(row).forEach(function (k) { if (db[table][i][k] !== row[k]) changes[k] = [db[table][i][k], row[k]]; });
        db[table][i] = Object.assign({}, db[table][i], row);
      } else db[table].unshift(row);
      demoAudit(db, isNew ? "insert" : "update", table, row, changes);
      demoSave(db);
      return delay(90).then(function () { return clone(db[table].find(function (r) { return r.id === row.id; })); });
    },
    deleteRow: function (table, id) {
      var db = demoLoad();
      var hilang = (db[table] || []).find(function (r) { return r.id === id; });
      db[table] = db[table].filter(function (r) { return r.id !== id; });
      demoAudit(db, "delete", table, hilang || { id: id }, {});
      demoSave(db);
      return delay(70).then(function () { return true; });
    },
    /* ---------- Realtime & Cadangan (v1.9) ---------- */
    /* Mode Demo tidak punya server: tidak ada notifikasi perubahan
       dari luar. Kembalikan null agar dashboard otomatis memakai
       polling sebagai gantinya. */
    subscribeRealtime: function () { return null; },
    unsubscribeRealtime: function () { /* tidak ada */ },
    /* Baca utuh satu tabel (dipakai fitur Cadangan JSON). */
    fetchTable: function (table) {
      var db = demoLoad();
      return delay(40).then(function () { return clone(db[table] || []); });
    },
    /* ---------- Notifikasi (v1.10) ---------- */
    getNotifications: function (opt) {
      opt = opt || {};
      var db = demoLoad();
      var list = clone(db.notifications || []);
      list.sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });
      if (opt.limit) list = list.slice(0, opt.limit);
      return delay(60).then(function () { return list; });
    },
    getUnreadCount: function () {
      var db = demoLoad();
      return delay(40).then(function () { return (db.notifications || []).filter(function (n) { return !n.is_read; }).length; });
    },
    createNotification: function (row) {
      var db = demoLoad();
      var n = demoPushNotification(db, row);
      demoSave(db);
      return delay(60).then(function () { return clone(n); });
    },
    markNotificationRead: function (id) {
      var db = demoLoad();
      var n = db.notifications.find(function (x) { return x.id === id; });
      if (n) n.is_read = true;
      demoSave(db);
      return delay(50).then(function () { return true; });
    },
    markAllNotificationsRead: function () {
      var db = demoLoad();
      (db.notifications || []).forEach(function (n) { n.is_read = true; });
      demoSave(db);
      return delay(60).then(function () { return true; });
    },
    deleteNotification: function (id) {
      var db = demoLoad();
      db.notifications = (db.notifications || []).filter(function (x) { return x.id !== id; });
      demoSave(db);
      return delay(50).then(function () { return true; });
    },
    deleteReadNotifications: function () {
      var db = demoLoad();
      var before = (db.notifications || []).length;
      db.notifications = (db.notifications || []).filter(function (x) { return !x.is_read; });
      demoSave(db);
      return delay(60).then(function () { return before - db.notifications.length; });
    },
    /* ---------- Ringkasan bulanan (v1.10) ---------- */
    getMonthlySummaries: function () {
      var db = demoLoad();
      var list = clone(db.monthly_summaries || []);
      list.sort(function (a, b) { return String(b.period).localeCompare(String(a.period)); });
      return delay(80).then(function () { return list; });
    },
    upsertMonthlySummary: function (row) {
      var db = demoLoad();
      if (!Array.isArray(db.monthly_summaries)) db.monthly_summaries = [];
      var i = db.monthly_summaries.findIndex(function (r) { return r.period === row.period; });
      var now = new Date().toISOString();
      row.generated_at = now;
      if (i > -1) { db.monthly_summaries[i] = Object.assign({}, db.monthly_summaries[i], row); }
      else { row.id = uuid(); row.created_at = now; db.monthly_summaries.unshift(row); }
      demoSave(db);
      return delay(80).then(function () { return clone(db.monthly_summaries.find(function (r) { return r.period === row.period; })); });
    },
    /* ---------- v1.12: testimoni publik + moderasi ---------- */
    submitTestimonial: function (row) {
      var db = demoLoad();
      var t = Object.assign({
        id: uuid(), rating: 5, is_active: true, approved: false,
        organization: "", created_at: new Date().toISOString()
      }, row);
      db.testimonials.unshift(t);
      demoAudit(db, "insert", "testimonials", t, {}, "(publik)");
      demoSave(db);
      return delay(90).then(function () { return clone(t); });
    },
    /* ---------- v1.12: log aktivitas ---------- */
    getAuditLog: function (opt) {
      opt = opt || {};
      var db = demoLoad();
      var list = clone(db.audit_log || []);
      list.sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
      if (opt.limit) list = list.slice(0, opt.limit);
      return delay(60).then(function () { return list; });
    },
    purgeAudit: function (days) {
      var db = demoLoad();
      var batas = Date.now() - (days || 90) * 86400000;
      var sisa = db.audit_log || [];
      var n = sisa.length;
      db.audit_log = sisa.filter(function (a) { return new Date(a.at).getTime() >= batas; });
      n = n - db.audit_log.length;
      demoSave(db);
      return delay(70).then(function () { return n; });
    },
    /* ---------- v1.12: tim admin ---------- */
    getAdmins: function () {
      var db = demoLoad();
      return delay(60).then(function () { return clone(db.admins || []); });
    },
    getMyRole: function (uid, email) {
      var db = demoLoad();
      var me = (db.admins || []).find(function (a) {
        return (uid && a.user_id === uid) || (email && a.email === email);
      });
      return delay(40).then(function () { return (me && me.role) || "editor"; });
    },
    setAdminRole: function (uid, role) {
      var db = demoLoad();
      var me = (db.admins || []).find(function (a) { return a.user_id === uid; });
      if (!me) throw new Error("Admin tidak ditemukan.");
      if (role === "editor") {
        var saya = (db.admins || []).find(function (a) { return a.email === "admin@aplikasiku.nd"; });
        var superLain = (db.admins || []).filter(function (a) { return a.role === "superadmin" && a.user_id !== uid; });
        if (me.role === "superadmin" && !superLain.length) throw new Error("Harus tetap ada minimal satu superadmin.");
        if (saya && saya.user_id === uid) throw new Error("Anda tidak dapat menurunkan peran diri sendiri.");
      }
      var lama = me.role;
      me.role = role;
      demoAudit(db, "update", "admins", me, { role: [lama, role] });
      demoSave(db);
      return delay(70).then(function () { return "OK"; });
    },
    addAdminByEmail: function (email, role) {
      var db = demoLoad();
      email = String(email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error("Email tidak valid.");
      if ((db.admins || []).some(function (a) { return a.email.toLowerCase() === email; })) throw new Error("Pengguna ini sudah menjadi admin.");
      var t = { user_id: "adm-" + uuid().slice(0, 8), email: email, role: role === "superadmin" ? "superadmin" : "editor", created_at: new Date().toISOString() };
      db.admins.push(t);
      demoAudit(db, "insert", "admins", t, {});
      demoSave(db);
      return delay(70).then(function () { return "OK"; });
    },
    removeAdmin: function (uid) {
      var db = demoLoad();
      if ((db.admins || []).length <= 1) throw new Error("Tidak boleh menghapus admin terakhir.");
      var t = (db.admins || []).find(function (a) { return a.user_id === uid; });
      if (t && t.role === "superadmin" && db.admins.filter(function (a) { return a.role === "superadmin"; }).length <= 1) throw new Error("Harus tetap ada minimal satu superadmin.");
      db.admins = db.admins.filter(function (a) { return a.user_id !== uid; });
      demoAudit(db, "delete", "admins", t || { id: uid }, {});
      demoSave(db);
      return delay(70).then(function () { return "OK"; });
    }
  };

  window.__demoDB = demoDB;
  window.__helpers = { uuid: uuid, slugify: slugify, delay: delay, clone: clone, attachCat: attachCat, mapCategoryName: mapCategoryName, mergeSettings: mergeSettings };
})();

/* ============================================================
     MODE SUPABASE — Database + Auth + Storage sungguhan
     ============================================================ */
(function () {
  "use strict";
  if (window.APLIKASIKU_MODE !== "supabase" || !window.supabase || !window.supabase.createClient) return;

  var CFG = window.APLIKASIKU_CONFIG;
  var BUCKET = CFG.STORAGE_BUCKET || "media";
  var sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
  var H = window.__helpers;
  var mergeSettings = H.mergeSettings; /* fungsi gabungan pengaturan — didefinisikan pada IIFE Mode Demo di atas */
  var DEFAULTS = window.DEMO_SETTINGS || {};
  var _catCache = null, _isAdmin = null;

  function catMap(list) { var m = {}; (list || []).forEach(function (c) { m[c.slug] = c.id; }); return m; }

  var supaDB = {
    mode: "supabase",
    getSettings: function () {
      return sb.from("website_settings").select("setting_key,setting_value")
        .then(function (r) {
          if (r.error) throw r.error;
          var rows = {};
          (r.data || []).forEach(function (s) { rows[s.setting_key] = s.setting_value; });
          return mergeSettings(rows);
        });
    },
    saveSettings: function (obj) {
      var rows = Object.keys(obj || {}).map(function (k) {
        return { setting_key: k, setting_value: String(obj[k]), updated_at: new Date().toISOString() };
      });
      return sb.from("website_settings").upsert(rows, { onConflict: "setting_key" }).then(function (r) {
        if (r.error) throw r.error; return true;
      });
    },
    getCategories: function () {
      return sb.from("categories").select("*").order("created_at").then(function (r) {
        if (r.error) throw r.error;
        _catCache = r.data;
        return sb.from("applications").select("category_id").then(function (r2) {
          var counts = {};
          (r2.data || []).forEach(function (a) { counts[a.category_id] = (counts[a.category_id] || 0) + 1; });
          return (r.data || []).map(function (c) { c.app_count = counts[c.id] || 0; return c; });
        });
      });
    },
    getApplications: function (opt) {
      opt = opt || {};
      var q = sb.from("applications").select("*, category:categories(id,name,slug,icon)", { count: "exact" });
      var build = function (catIdMap) {
        if (opt.category && catIdMap) { var cid = catIdMap[opt.category]; if (cid) q = q.eq("category_id", cid); }
        if (opt.status) q = q.eq("status", opt.status);
        if (opt.featuredOnly) q = q.eq("is_featured", true);
        if (opt.excludeId) q = q.neq("id", opt.excludeId);
        if (opt.q) {
          var safe = String(opt.q).replace(/[,()%]/g, "");
          if (safe) q = q.or("name.ilike.%" + safe + "%,short_description.ilike.%" + safe + "%,full_description.ilike.%" + safe + "%");
        }
        if (opt.sort === "popular") q = q.order("view_count", { ascending: false });
        else if (opt.sort === "name") q = q.order("name", { ascending: true });
        else q = q.order("created_at", { ascending: false });
        if (opt.limit != null) q = q.range(opt.offset || 0, (opt.offset || 0) + opt.limit - 1);
        return q.then(function (r) {
          if (r.error) throw r.error;
          return { items: r.data || [], total: r.count || (r.data || []).length, hasMore: opt.limit ? ((opt.offset || 0) + (r.data || []).length) < (r.count || 0) : false };
        });
      };
      if (opt.category) {
        return this.__catIds().then(build);
      }
      return build(null);
    },
    __catIds: function () {
      if (_catCache) return Promise.resolve(catMap(_catCache));
      return sb.from("categories").select("id,slug").then(function (r) {
        if (r.error) throw r.error;
        _catCache = r.data; return catMap(r.data);
      });
    },
    getApplication: function (slug) {
      return sb.from("applications").select("*, category:categories(id,name,slug,icon)").eq("slug", slug).maybeSingle()
        .then(function (r) { if (r.error) throw r.error; return r.data; });
    },
    getApplicationById: function (id) {
      return sb.from("applications").select("*, category:categories(id,name,slug,icon)").eq("id", id).maybeSingle()
        .then(function (r) { if (r.error) throw r.error; return r.data; });
    },
    /* ---------- Aplikasi Demo (index.html) ----------
       Konten demo disimpan di tabel app_demos, BUKAN sebagai file di
       bucket publik — sehingga tidak ada URL file yang bisa dibagikan
       atau diunduh langsung. Tombol unduh di halaman viewer hanya muncul
       bila admin mengizinkan (kolom allow_download). */
    getDemoByApp: function (appId, withContent) {
      var cols = withContent ? "*" : "id,application_id,file_name,size_bytes,allow_download,created_at,updated_at";
      return sb.from("app_demos").select(cols).eq("application_id", appId).maybeSingle()
        .then(function (r) { if (r.error) throw r.error; return r.data || null; });
    },
    saveDemo: function (appId, data) {
      var row = {
        application_id: appId,
        file_name: data.file_name || "index.html",
        content: String(data.content || ""),
        size_bytes: Number(data.size_bytes) || String(data.content || "").length,
        allow_download: !!data.allow_download,
        updated_at: new Date().toISOString()
      };
      return sb.from("app_demos").upsert(row, { onConflict: "application_id" })
        .select("id,application_id,file_name,size_bytes,allow_download,updated_at").single()
        .then(function (r) { if (r.error) throw r.error; return r.data; });
    },
    deleteDemo: function (appId) {
      return sb.from("app_demos").delete().eq("application_id", appId)
        .then(function (r) { if (r.error) throw r.error; return true; });
    },
    incrementView: function (id) {
      return sb.rpc("increment_app_view", { p_app_id: id }).then(function (r) { if (r.error) console.warn(r.error); });
    },
    createInquiry: function (data) {
      var token = data.turnstile_token || "";
      var row = {
        full_name: data.full_name, organization: data.organization, whatsapp: data.whatsapp, email: data.email,
        application_id: data.application_id || null, inquiry_type: data.inquiry_type || "Konsultasi",
        description: data.description, desired_features: data.desired_features || "",
        budget: data.budget || "", target_date: data.target_date || null, status: "Baru"
      };
      function insertLangsung() {
        return sb.from("inquiries").insert(row).select().single().then(function (r) {
          if (r.error) throw r.error; return r.data;
        });
      }
      /* Jalur utama: Edge Function `inquiry-notify` (mode submit) —
         verifikasi token Turnstile DI SERVER, insert service role, lalu
         email notifikasi menyusul otomatis via trigger database.
         Jalur cadangan (masa transisi): insert anon langsung, dipakai
         HANYA bila fungsi belum di-deploy (404) atau gagal jaringan —
         kegagalan validasi/verifikasi (4xx dari fungsi) TIDAK di-fallback
         agar proteksi anti-spam tidak bisa dilewati. */
      var url = String((sb && sb.supabaseUrl) || CFG.SUPABASE_URL || "")
        .replace(/\/+$/, "") + "/functions/v1/inquiry-notify";
      return fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "apikey": CFG.SUPABASE_ANON_KEY || "" },
        body: JSON.stringify({
          mode: "submit",
          data: Object.assign({}, row, { website: data.website || "" }),
          turnstile_token: token
        })
      }).then(function (res) {
        if (res.status === 404) throw { fnTidakAda: true };
        if (!res.ok) {
          return res.json().catch(function () { return {}; }).then(function (j) {
            throw new Error(j.error || "HTTP " + res.status);
          });
        }
        return res.json();
      }).catch(function (err) {
        if ((err && err.fnTidakAda) || err instanceof TypeError) {
          console.warn("inquiry-notify belum tersedia — memakai insert anon langsung (masa transisi).");
          return insertLangsung();
        }
        throw err;
      });
    },
    getInquiries: function () {
      return sb.from("inquiries").select("*, application:applications(name)").order("created_at", { ascending: false })
        .then(function (r) {
          if (r.error) throw r.error;
          return (r.data || []).map(function (i) {
            i.application_name = i.application ? i.application.name : (i.inquiry_type || "Custom");
            return i;
          });
        });
    },
    updateInquiry: function (id, patch) {
      return sb.from("inquiries").update(patch).eq("id", id).select().single().then(function (r) {
        if (r.error) throw r.error; return r.data;
      });
    },
    addFollowUp: function (data) {
      return sb.from("follow_ups").insert({
        inquiry_id: data.inquiry_id, note: data.note,
        follow_up_date: data.follow_up_date || new Date().toISOString().slice(0, 10),
        created_by: data.created_by || "admin"
      }).select().single().then(function (r) { if (r.error) throw r.error; return r.data; });
    },
    getFollowUps: function (inquiryId) {
      return sb.from("follow_ups").select("*").eq("inquiry_id", inquiryId).order("created_at", { ascending: false })
        .then(function (r) { if (r.error) throw r.error; return r.data || []; });
    },
    getTestimonials: function (activeOnly) {
      var q = sb.from("testimonials").select("*").order("created_at", { ascending: false });
      /* v1.12: tampilan publik hanya testimoni aktif + sudah dimoderasi */
      if (activeOnly) q = q.eq("is_active", true).eq("approved", true);
      return q.then(function (r) { if (r.error) throw r.error; return r.data || []; });
    },
    getFaqs: function (activeOnly) {
      var q = sb.from("faqs").select("*").order("created_at");
      if (activeOnly) q = q.eq("is_active", true);
      return q.then(function (r) { if (r.error) throw r.error; return r.data || []; });
    },
    getPosts: function (opt) {
      opt = opt || {};
      var q = sb.from("posts").select("*").order("published_at", { ascending: false });
      if (opt.publishedOnly) q = q.eq("is_published", true);
      if (opt.slug) return q.eq("slug", opt.slug).maybeSingle().then(function (r) { if (r.error) throw r.error; return r.data; });
      return q.then(function (r) { if (r.error) throw r.error; return r.data || []; });
    },
    uploadImage: function (file, folder) {
      if (!file) return Promise.reject(new Error("File tidak ada"));
      var ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      var path = (folder || "uploads") + "/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
      return sb.storage.from(BUCKET).upload(path, file, { cacheControl: "3600", upsert: false })
        .then(function (r) {
          if (r.error) throw r.error;
          return sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
        });
    },
    upsertRow: function (table, row) {
      var r2 = Object.assign({}, row);
      delete r2.category;
      if (!r2.id) { delete r2.id; r2.created_at = new Date().toISOString(); }
      r2.updated_at = new Date().toISOString();
      return sb.from(table).upsert(r2).select().single().then(function (r) {
        if (r.error) throw r.error; return r.data;
      });
    },
    deleteRow: function (table, id) {
      return sb.from(table).delete().eq("id", id).then(function (r) { if (r.error) throw r.error; return true; });
    },
    /* ---------- Realtime (v1.9) ----------
       Berlangganan perubahan postgres_changes untuk daftar tabel —
       dipakai dashboard agar statistik grafik mengikuti data REALTIME.
       Syarat di sisi database (sql/realtime-dashboard.sql):
       tabel wajib ditambahkan ke publication supabase_realtime, dan
       karena notifikasi menghormati RLS, hanya admin yang benar-benar
       menerima event baris inquiries/follow_ups.
       Mengembalikan channel (untuk unsubscribeRealtime) atau null bila
       pustaka realtime tidak tersedia.
       v1.10: nama channel dibuat UNIK setiap pemanggilan — beberapa
       modul (dashboard, pusat notifikasi) berlangganan bersamaan dan
       channel bertopik sama tidak boleh dibuat ganda di supabase-js. */
    subscribeRealtime: function (tables, onChange, onStatus) {
      if (!sb.channel || !sb.removeChannel) return null;
      var ch = sb.channel("apknd-admin-live-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
      (tables || ["inquiries", "applications", "categories", "testimonials", "faqs", "posts"]).forEach(function (t) {
        ch = ch.on("postgres_changes", { event: "*", schema: "public", table: t }, function () { onChange(t); });
      });
      ch.subscribe(function (status) { if (onStatus) onStatus(status); });
      return ch;
    },
    unsubscribeRealtime: function (ch) {
      if (ch && sb.removeChannel) sb.removeChannel(ch);
    },
    /* ---------- Cadangan JSON (v1.9) ----------
       Baca utuh satu tabel (RLS tetap berlaku: admin hanya menerima
       baris yang boleh ia lihat). */
    fetchTable: function (table) {
      return sb.from(table).select("*").then(function (r) {
        if (r.error) throw r.error;
        return r.data || [];
      });
    },
    /* ---------- Notifikasi (v1.10) ----------
       Pusat notifikasi dashboard. Pada Mode Supabase baris notifikasi
       dibuat oleh TRIGGER database (sql/notifikasi-ringkasan.sql)
       sehingga tetap tercatat meski dashboard sedang ditutup; realtime
       mengantarkan baris baru ke lonceng tanpa memuat ulang. */
    getNotifications: function (opt) {
      opt = opt || {};
      var q = sb.from("notifications").select("*").order("created_at", { ascending: false });
      if (opt.limit) q = q.limit(opt.limit);
      return q.then(function (r) { if (r.error) throw r.error; return r.data || []; });
    },
    getUnreadCount: function () {
      return sb.from("notifications").select("id", { count: "exact", head: true }).eq("is_read", false)
        .then(function (r) { if (r.error) throw r.error; return r.count || 0; });
    },
    createNotification: function (row) {
      return sb.from("notifications").insert(row).select().single()
        .then(function (r) { if (r.error) throw r.error; return r.data; });
    },
    markNotificationRead: function (id) {
      return sb.from("notifications").update({ is_read: true }).eq("id", id)
        .then(function (r) { if (r.error) throw r.error; return true; });
    },
    markAllNotificationsRead: function () {
      return sb.from("notifications").update({ is_read: true }).eq("is_read", false)
        .then(function (r) { if (r.error) throw r.error; return true; });
    },
    deleteNotification: function (id) {
      return sb.from("notifications").delete().eq("id", id)
        .then(function (r) { if (r.error) throw r.error; return true; });
    },
    deleteReadNotifications: function () {
      return sb.from("notifications").delete().eq("is_read", true)
        .then(function (r) { if (r.error) throw r.error; return true; });
    },
    /* ---------- Ringkasan bulanan (v1.10) ----------
       Perhitungan ringkasan dilakukan di klien dari data inquiries /
       applications / follow_ups, lalu disimpan sebagai snapshot —
       sehingga tetap tersedia walau sumber data lama dipindah/retensi. */
    getMonthlySummaries: function () {
      return sb.from("monthly_summaries").select("*").order("period", { ascending: false })
        .then(function (r) { if (r.error) throw r.error; return r.data || []; });
    },
    upsertMonthlySummary: function (row) {
      var r2 = Object.assign({}, row);
      delete r2.id;
      r2.generated_at = new Date().toISOString();
      return sb.from("monthly_summaries").upsert(r2, { onConflict: "period" }).select().single()
        .then(function (r) { if (r.error) throw r.error; return r.data; });
    },
    /* ---------- v1.12: testimoni publik + moderasi ----------
       Kiriman publik dipaksa approved=false oleh kebijakan RLS
       (sql/peningkatan-v1.12.sql) — moderasi admin di seksi Konten. */
    submitTestimonial: function (row) {
      var ins = {
        customer_name: String(row.customer_name || "").trim(),
        organization: String(row.organization || "").trim(),
        content: String(row.content || "").trim(),
        rating: Math.min(5, Math.max(1, Number(row.rating) || 5)),
        is_active: true,
        approved: false
      };
      return sb.from("testimonials").insert(ins).select().single()
        .then(function (r) { if (r.error) throw r.error; return r.data; });
    },
    /* ---------- v1.12: log aktivitas ---------- */
    getAuditLog: function (opt) {
      opt = opt || {};
      var q = sb.from("audit_log").select("*").order("at", { ascending: false });
      if (opt.limit) q = q.limit(opt.limit);
      return q.then(function (r) { if (r.error) throw r.error; return r.data || []; });
    },
    purgeAudit: function (days) {
      return sb.rpc("apknd_purge_audit", { p_days: days || 90 })
        .then(function (r) { if (r.error) throw r.error; return r.data || 0; });
    },
    /* ---------- v1.12: tim admin ---------- */
    getAdmins: function () {
      return sb.rpc("apknd_list_admins")
        .then(function (r) { if (r.error) throw r.error; return r.data || []; });
    },
    getMyRole: function (uid) {
      return sb.from("admins").select("role").eq("user_id", uid).maybeSingle()
        .then(function (r) { if (r.error) throw r.error; return (r.data && r.data.role) || "editor"; });
    },
    setAdminRole: function (uid, role) {
      return sb.rpc("apknd_set_admin_role", { p_user_id: uid, p_role: role })
        .then(function (r) { if (r.error) throw r.error; return r.data; });
    },
    addAdminByEmail: function (email, role) {
      return sb.rpc("apknd_add_admin", { p_email: email, p_role: role })
        .then(function (r) { if (r.error) throw r.error; return r.data; });
    },
    removeAdmin: function (uid) {
      return sb.rpc("apknd_remove_admin", { p_user_id: uid })
        .then(function (r) { if (r.error) throw r.error; return r.data; });
    }
  };

  /* ---------- Auth ---------- */
  /* Terjemahkan error Supabase Auth menjadi pesan Bahasa Indonesia
     yang bisa langsung ditindaklanjuti (bukan hanya "Login gagal"). */
  function translateAuthError(err) {
    var code = String((err && (err.code || err.error_code)) || "");
    var msg = String((err && (err.message || err.msg)) || err || "");
    if (code === "email_not_confirmed" || /not confirmed/i.test(msg)) {
      return new Error("Email belum dikonfirmasi, jadi Supabase menolak login. Perbaiki dengan salah satu cara: (1) Dashboard Supabase -> Authentication -> Users -> klik titik tiga pada user Anda -> 'Confirm user'; atau (2) Authentication -> Sign In -> Providers -> Email -> matikan toggle 'Confirm email'. Lalu login lagi.");
    }
    if (code === "invalid_credentials" || /invalid login credentials/i.test(msg)) {
      return new Error("Email atau password salah. Gunakan email + password yang Anda isikan saat membuat user di Authentication -> Users (Add user).");
    }
    if (code === "user_banned" || /banned/i.test(msg)) {
      return new Error("Akun ini berstatus banned (diblokir). Buka Authentication -> Users -> klik user Anda -> hilangkan status banned.");
    }
    if (code === "user_not_found" || /user not found/i.test(msg)) {
      return new Error("Email tidak ditemukan di Authentication -> Users. Buat dulu user admin di sana (lihat Panduan Bagian 5).");
    }
    if (code === "over_request_rate_limit" || /rate limit/i.test(msg)) {
      return new Error("Terlalu banyak percobaan login dalam waktu singkat. Tunggu sekitar 1 menit lalu coba lagi.");
    }
    return err instanceof Error ? err : new Error(msg || "Login gagal.");
  }

  var supaAuth = {
    mode: "supabase",
    getSession: function () { return sb.auth.getSession().then(function (r) { return r.data.session; }); },
    signIn: function (email, password) {
      return sb.auth.signInWithPassword({ email: email, password: password }).then(function (r) {
        if (r.error) throw translateAuthError(r.error);
        _isAdmin = null;
        var uid = (r.data && r.data.user && r.data.user.id) || "";
        return supaAuth.isAdmin().then(function (ok) {
          if (ok) return r.data.session;
          return supaAuth.signOut().then(function () {
            throw new Error(
              "Login berhasil, tetapi akun ini belum tercatat di tabel admins sehingga dashboard menolak. " +
              "User ID Anda: " + (uid || "lihat Authentication > Users") + ". " +
              "Perbaikan: Supabase Dashboard -> SQL Editor, jalankan: " +
              "insert into public.admins (user_id) select id from auth.users where not exists (select 1 from public.admins); " +
              "lalu login ulang. Penyebab umum: user dibuat SEBELUM skema SQL dijalankan, sehingga trigger otomatis tidak sempat mencatatnya."
            );
          });
        });
      });
    },
    signOut: function () { return sb.auth.signOut(); },
    /* Cek baris admins milik user sendiri (bukan semua baris).
       Error DB sengaja dilempar, bukan ditelan — agar penyebab
       sebenarnya (mis. kebijakan RLS rusak) tampil di layar. */
    isAdmin: function () {
      if (_isAdmin !== null) return Promise.resolve(_isAdmin);
      return supaAuth.getSession().then(function (session) {
        var uid = session && session.user && session.user.id;
        if (!uid) { _isAdmin = false; return _isAdmin; }
        return sb.from("admins").select("user_id").eq("user_id", uid).maybeSingle().then(function (r) {
          if (r.error) throw r.error;
          _isAdmin = !!r.data;
          return _isAdmin;
        });
      });
    },
    onChange: function (cb) { sb.auth.onAuthStateChange(function (_e, session) { cb(session); }); },
    sendReset: function (email) { return sb.auth.resetPasswordForEmail(email); }
  };

  window.DB = supaDB;
  window.Auth = supaAuth;
  window.__supabaseClient = sb;
})();

/* ---------- Ekspor akhir: pilih backend sesuai mode ---------- */
(function () {
  if (!window.DB) {
    var demo = window.__demoDB;
    var H = window.__helpers;
    var LS_SESSION = "apknd_demo_session";
    var demoAuth = {
      mode: "demo",
      getSession: function () {
        try { return Promise.resolve(JSON.parse(localStorage.getItem(LS_SESSION) || "null")); }
        catch (e) { return Promise.resolve(null); }
      },
      signIn: function (email, password) {
        var cfg = window.APLIKASIKU_CONFIG;
        if (String(email).trim().toLowerCase() === cfg.DEMO_ADMIN_EMAIL && password === cfg.DEMO_ADMIN_PASSWORD) {
          var s = { user: { email: cfg.DEMO_ADMIN_EMAIL, id: "demo-admin" }, demo: true };
          localStorage.setItem(LS_SESSION, JSON.stringify(s));
          return H.delay(250).then(function () { return s; });
        }
        return H.delay(250).then(function () {
          throw new Error("Email atau password demo salah. Gunakan " + cfg.DEMO_ADMIN_EMAIL + " / " + cfg.DEMO_ADMIN_PASSWORD);
        });
      },
      signOut: function () { localStorage.removeItem(LS_SESSION); return Promise.resolve(); },
      isAdmin: function () { return demoAuth.getSession().then(function (s) { return !!s; }); },
      onChange: function (cb) { demoAuth.getSession().then(cb); },
      sendReset: function () {
        return Promise.reject(new Error("Reset password hanya tersedia pada mode Supabase."));
      }
    };
    demo.mode = "demo";
    window.DB = demo;
    window.Auth = demoAuth;
  }
  /* wrapper CRUD generik untuk kedua mode */
  var DB = window.DB;
  DB.mode = DB.mode || window.APLIKASIKU_MODE;
  DB.upsertCategory = function (r) { return DB.upsertRow("categories", r); };
  DB.upsertApplication = function (r) { return DB.upsertRow("applications", r); };
  DB.upsertTestimonial = function (r) { return DB.upsertRow("testimonials", r); };
  DB.upsertFaq = function (r) { return DB.upsertRow("faqs", r); };
  DB.upsertPost = function (r) { return DB.upsertRow("posts", r); };
  DB.deleteCategory = function (id) { return DB.deleteRow("categories", id); };
  DB.deleteApplication = function (id) { return DB.deleteRow("applications", id); };
  DB.deleteTestimonial = function (id) { return DB.deleteRow("testimonials", id); };
  DB.deleteFaq = function (id) { return DB.deleteRow("faqs", id); };
  DB.deletePost = function (id) { return DB.deleteRow("posts", id); };

  /* ---------- Uji koneksi Supabase (dipakai tab Koneksi Supabase) ----------
     Membuat klien sementara dari URL+key yang diketik user (belum
     harus tersimpan), lalu membaca 1 baris website_settings dan
     mengecek keterbacaan bucket storage. */
  DB.testConnection = function (url, key) {
    if (!url || !key) return Promise.reject(new Error("URL dan anon key wajib diisi terlebih dahulu."));
    if (!/^https:\/\/.+\..+/i.test(String(url).trim())) {
      return Promise.reject(new Error("Format URL tidak valid (harus diawali https://). Contoh: https://abcdefghijk.supabase.co"));
    }
    if (!window.supabase || !window.supabase.createClient) {
      return Promise.reject(new Error("Pustaka Supabase JS gagal dimuat. Periksa koneksi internet / CDN lalu muat ulang halaman."));
    }
    var client;
    try { client = window.supabase.createClient(String(url).trim().replace(/\/$/, ""), String(key).trim()); }
    catch (e) { return Promise.reject(new Error("Gagal membuat klien: " + e.message)); }
    var B = window.APLIKASIKU_CONFIG.STORAGE_BUCKET || "media";
    return client.from("website_settings").select("setting_key").limit(1).then(function (r) {
      if (r.error) {
        var msg = r.error.message || "Query gagal";
        if (/relation|does not exist|schema/i.test(msg)) msg += " — kemungkinan SQL (sql/supabase-schema.sql) belum dijalankan di Supabase SQL Editor.";
        if (/JWT|apikey|Invalid API key/i.test(msg)) msg += " — periksa kembali anon key Anda (bukan service_role).";
        return { ok: false, message: msg, storage: "" };
      }
      return client.storage.from(B).list("", { limit: 1 }).then(function (sr) {
        return {
          ok: true,
          message: "Berhasil! Database terhubung dan tabel website_settings dapat dibaca.",
          storage: sr && sr.error ? ("Bucket \"" + B + "\" belum dapat dibaca — buat bucket publik \"" + B + "\" (Panduan Bagian 4) agar upload logo berfungsi.") : ("Bucket storage \"" + B + "\" juga siap dipakai untuk upload logo/gambar.")
        };
      }).catch(function () {
        return { ok: true, message: "Berhasil! Database terhubung.", storage: "Bucket storage \"" + B + "\" belum dapat dibaca — buat bucket publik (Panduan Bagian 4)." };
      });
    }, function (netErr) {
      return { ok: false, message: "Tidak dapat menghubungi server Supabase. Periksa URL dan koneksi internet Anda. " + (netErr && netErr.message ? "(" + netErr.message + ")" : ""), storage: "" };
    });
  };
})();

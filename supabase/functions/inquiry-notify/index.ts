/* ============================================================
   APLIKASIKU.ND — Edge Function: inquiry-notify (v1.6)
   ------------------------------------------------------------
   SATU fungsi, DUA mode panggilan:

   1) MODE SUBMIT  (dari browser, body: { mode: "submit", data, turnstile_token })
      - Verifikasi token Cloudflare Turnstile ke endpoint siteverify
        di SERVER (secret TURNSTILE_SECRET_KEY) — bot yang memanggil
        REST langsung DITOLAK.
      - Validasi + normalisasi field (panjang, format, honeypot).
      - Insert baris `inquiries` dengan SERVICE ROLE (bypass RLS
        hanya di server, tidak pernah bocor ke frontend).
      - Email notifikasi dikirim OTOMATIS oleh trigger database
        (sql/webhook-inquiry.sql) yang menyusul lewat mode webhook.

   2) MODE WEBHOOK (dari trigger database, body: { record: {...} })
      - Dipanggil pg_net SETIAP baris baru di `inquiries` — mengirim
        email bergaya merek ke admin via Resend. Berjalan di server,
        tidak bisa dilewati pengunjung.

   SEBELUM DEPLOY (sekali):
     1. Buat akun resender.com -> API Keys -> salin re_xxx
     2. Set secret (nilai TIDAK PERNAH masuk kode/frontend):
        supabase secrets set \
          RESEND_API_KEY=re_xxx \
          NOTIFY_EMAIL=admin@aplikasikund.com \
          WEBHOOK_SECRET=ganti-dengan-teks-acak-panjang \
          TURNSTILE_SECRET_KEY=0x4AAAAAAA... \
          FROM_EMAIL="Aplikasiku.nd <notifikasi@aplikasikund.com>" \
          SITE_URL="https://aplikasikund.com"
        (FROM_EMAIL boleh diabaikan bila domain belum diverifikasi
         di Resend — nilai bawaan memakai sandbox onboarding@resend.dev
         yang hanya bisa mengirim ke email pemilik akun Resend.
         TURNSTILE_SECRET_KEY boleh diabaikan bila widget Turnstile
         belum diaktifkan — verifikasi dilewati selama masa transisi.)
     3. supabase functions deploy inquiry-notify --no-verify-jwt
        (tambahkan --project-ref <ref> bila tidak terhubung)
   ============================================================ */

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const NOTIFY_EMAIL = Deno.env.get("NOTIFY_EMAIL") ?? "";
const FROM_EMAIL = Deno.env.get("FROM_EMAIL") ??
  "Aplikasiku.nd <onboarding@resend.dev>";
const WEBHOOK_SECRET = Deno.env.get("WEBHOOK_SECRET") ?? "";
const SITE_URL = Deno.env.get("SITE_URL") ?? "";
const TURNSTILE_SECRET = Deno.env.get("TURNSTILE_SECRET_KEY") ?? "";

/* CORS: fungsi dipanggil dari browser (mode submit) DAN dari
   server Supabase (mode webhook) — wajib ada pada SEMUA respons. */
const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Apikey, x-webhook-secret",
  "Access-Control-Max-Age": "86400",
};

/* Amankan output HTML (nilai berasal dari input publik) */
function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });
}

/* ---------- MODE SUBMIT: validasi & normalisasi ---------- */

const LIMIT = {
  full_name: 100, organization: 150, whatsapp: 17, email: 200,
  inquiry_type: 120, description: 5000, desired_features: 2000,
  budget: 60, target_date: 10, application_id: 40,
};

function bersihkan(d: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(LIMIT)) {
    out[k] = String(d[k] ?? "").trim().slice(0, LIMIT[k]);
  }
  if (!out.target_date) out.target_date = null;
  if (!out.application_id) out.application_id = null;
  out.whatsapp = String(out.whatsapp).replace(/\D/g, "");
  return out;
}

function validasi(d: Record<string, unknown>): string | null {
  const s = (k: string) => String(d[k] ?? "");
  if (s("full_name").length < 3) return "Nama belum lengkap (minimal 3 karakter).";
  if (s("whatsapp").length < 9 || s("whatsapp").length > 16) {
    return "Nomor WhatsApp tidak valid.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s("email"))) return "Email tidak valid.";
  if (s("description").length < 10) return "Deskripsi terlalu singkat (minimal 10 karakter).";
  return null;
}

/* Verifikasi token Turnstile di SERVER (endpoint siteverify).
   Secret belum dipasang -> lewati (masa transisi; formulir tetap hidup). */
async function cekTurnstile(token: string, ip: string): Promise<string | null> {
  if (!TURNSTILE_SECRET) return null;
  if (!token) return "Verifikasi keamanan (Turnstile) belum selesai.";
  const params = new URLSearchParams({ secret: TURNSTILE_SECRET, response: token });
  if (ip) params.set("remoteip", ip);
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params,
    });
    const j = await r.json();
    if (j.success) return null;
    console.warn("Turnstile gagal:", JSON.stringify(j["error-codes"] ?? []));
    return "Verifikasi keamanan gagal — muat ulang halaman lalu coba lagi.";
  } catch (_e) {
    return "Layanan verifikasi keamanan tidak dapat dihubungi — coba lagi.";
  }
}

async function handleSubmit(
  data: Record<string, unknown>,
  token: string,
  ip: string,
): Promise<Response> {
  /* Honeypot lapis server: bot yang memanggil fungsi langsung dan
     mengisi kolom "website" dianggap spam — pura-pura sukses, TANPA simpan. */
  if (String(data.website ?? "").trim()) return json({ ok: true, skipped: "honeypot" });

  const d = bersihkan(data);
  const err = validasi(d);
  if (err) return json({ error: err }, 400);

  const tsErr = await cekTurnstile(token, ip);
  if (tsErr) return json({ error: tsErr }, 400);

  /* Insert dengan service role (kunci otomatis tersedia di runtime
     Edge Function — tidak pernah dikirim ke frontend). */
  const sbUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const svc = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!sbUrl || !svc) return json({ error: "Konfigurasi server belum lengkap." }, 500);

  const r = await fetch(sbUrl.replace(/\/+$/, "") + "/rest/v1/inquiries", {
    method: "POST",
    headers: {
      "apikey": svc,
      "Authorization": `Bearer ${svc}`,
      "Content-Type": "application/json",
      "Prefer": "return=representation",
    },
    body: JSON.stringify({ ...d, status: "Baru" }),
  });
  if (!r.ok) {
    const t = await r.text();
    console.error("Insert inquiry gagal:", r.status, t.slice(0, 300));
    return json({ error: "Gagal menyimpan permintaan — coba lagi nanti." }, 500);
  }
  const rows = await r.json();
  const id = Array.isArray(rows) ? rows[0]?.id : rows?.id;
  return json({ ok: true, id: id ?? null }, 201);
}

/* ---------- MODE WEBHOOK: email admin via Resend ---------- */

/* Baris inquiry -> satu tabel HTML bergaya merek (navy + electric blue) */
function emailHtml(r: Record<string, unknown>): string {
  const rows: Array<[string, string]> = [
    ["Nama", esc(r.full_name)],
    ["Perusahaan / Lembaga", esc(r.organization) || "-"],
    ["WhatsApp", esc(r.whatsapp)],
    ["Email", esc(r.email)],
    ["Jenis", esc(r.inquiry_type) || "-"],
    ["Anggaran", esc(r.budget) || "-"],
    ["Target Selesai", esc(r.target_date) || "Fleksibel"],
    ["Fitur Diinginkan", esc(r.desired_features) || "-"],
  ];
  const adminLink = (SITE_URL ? SITE_URL.replace(/\/+$/, "") : "") + "/admin.html";
  return `<!doctype html><html><body style="margin:0;padding:0;background:#F3F6FB;font-family:Segoe UI,Arial,sans-serif">
  <div style="max-width:640px;margin:24px auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #E3EAF5">
    <div style="background:linear-gradient(135deg,#0A1F44,#123C8C);padding:26px 32px">
      <div style="color:#9BC1FF;font-size:12px;letter-spacing:.18em;text-transform:uppercase">Aplikasiku.nd</div>
      <div style="color:#fff;font-size:21px;font-weight:700;margin-top:6px">Permintaan Konsultasi Baru</div>
    </div>
    <div style="padding:26px 32px">
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        ${rows.map(([k, v]) => `<tr>
          <td style="padding:9px 0;color:#5A6B8C;width:180px;vertical-align:top">${k}</td>
          <td style="padding:9px 0;color:#0A1F44;font-weight:600;vertical-align:top">${v}</td>
        </tr>`).join("")}
      </table>
      <div style="margin-top:18px;padding:16px;background:#EEF4FF;border-radius:12px">
        <div style="font-size:12px;color:#5A6B8C;margin-bottom:6px">DESKRIPSI KEBUTUHAN</div>
        <div style="font-size:14px;color:#12233F;line-height:1.65;white-space:pre-wrap">${esc(r.description)}</div>
      </div>
      <a href="${esc(adminLink)}" style="display:inline-block;margin-top:22px;background:#2563EB;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600;font-size:14px">Buka Dashboard Admin</a>
    </div>
    <div style="background:#F7FAFF;padding:14px 32px;color:#8494B0;font-size:11px;border-top:1px solid #E3EAF5">
      Email otomatis dari database webhook &mdash; masuk ${esc(r.created_at ?? new Date().toISOString())}
    </div>
  </div>
</body></html>`;
}

async function handleWebhook(req: Request, body: { record?: Record<string, unknown> }): Promise<Response> {
  /* Gerbang rahasia: hanya panggilan trigger database yang membawa
     header cocok (verify_jwt fungsi dimatikan saat deploy — webhook
     database tidak membawa JWT pengguna). */
  if (WEBHOOK_SECRET && req.headers.get("x-webhook-secret") !== WEBHOOK_SECRET) {
    return json({ error: "Tidak sah" }, 401);
  }
  const rec = body?.record;
  if (!rec || !rec.full_name || !rec.email) {
    return json({ error: "Record tidak lengkap" }, 400);
  }

  /* Secret belum dipasang: jangan gagalkan webhook (hindari retry tak henti) */
  if (!RESEND_API_KEY || !NOTIFY_EMAIL) {
    return json({ sent: false, reason: "RESEND_API_KEY / NOTIFY_EMAIL belum di-set (supabase secrets set ...)" });
  }

  const nama = String(rec.full_name);
  const jenis = String(rec.inquiry_type ?? "Konsultasi");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: FROM_EMAIL,
      to: [NOTIFY_EMAIL],
      reply_to: String(rec.email),
      subject: `Permintaan Baru: ${nama} — ${jenis}`,
      html: emailHtml(rec),
    }),
  });

  if (!res.ok) {
    const detail = await res.text();
    console.error("Resend gagal:", res.status, detail.slice(0, 300));
    return json({ sent: false, status: res.status }, 502);
  }
  return json({ sent: true });
}

/* ---------- Router utama ---------- */

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "Method tidak diizinkan" }, 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch (_e) {
    return json({ error: "Body bukan JSON" }, 400);
  }

  /* Mode submit: dari browser (formulir kontak) */
  if (body?.mode === "submit") {
    const ip = req.headers.get("cf-connecting-ip") ??
      (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
    return handleSubmit(
      (body.data ?? {}) as Record<string, unknown>,
      String(body.turnstile_token ?? ""),
      ip,
    );
  }

  /* Mode webhook: dari trigger database (pg_net) */
  return handleWebhook(req, body as { record?: Record<string, unknown> });
});

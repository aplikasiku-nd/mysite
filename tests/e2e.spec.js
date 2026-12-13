/* ============================================================
   APLIKASIKU.ND — tests/e2e.spec.js (standar QA-001)
   Tujuh uji minimum yang menutup regresi yang pernah terjadi:
   beranda, katalog, klik ke detail, halaman privasi, file 404,
   kotak persetujuan kontak, pengiriman formulir kontak.
   Berjalan tanpa Supabase (Mode Demo — data dari demo-data.js).
   ============================================================ */
const { test, expect } = require("@playwright/test");

test.describe("APLIKASIKU.ND — uji inti", () => {
  test("beranda dimuat dengan judul dan hero", async ({ page }) => {
    await page.goto("/index.html");
    await expect(page).toHaveTitle(/Aplikasiku/i);
    await expect(page.locator("h1").first()).toBeVisible();
  });

  test("katalog menampilkan kartu aplikasi dari data demo", async ({ page }) => {
    await page.goto("/katalog.html");
    const card = page.locator(".app-card").first();
    await expect(card).toBeVisible({ timeout: 15000 });
    await expect(page.locator(".app-card__title a").first()).toBeVisible();
  });

  test("klik kartu katalog membuka halaman detail", async ({ page }) => {
    await page.goto("/katalog.html");
    await page.locator(".app-card__title a").first().click({ timeout: 15000 });
    await expect(page).toHaveURL(/detail\.html\?id=/);
    await expect(page.locator("h1").first()).toBeVisible();
  });

  test("kebijakan privasi tersedia dan berisi persetujuan PDP", async ({ page }) => {
    await page.goto("/kebijakan-privasi.html");
    await expect(page.locator("h1")).toContainText(/Privasi/i);
    await expect(page.locator("main")).toContainText("UU PDP");
  });

  test("404.html tersedia sebagai halaman error", async ({ page }) => {
    const res = await page.request.get("/404.html");
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body).toContain("404");
  });

  test("formulir kontak memuat kotak persetujuan privasi", async ({ page }) => {
    await page.goto("/kontak.html");
    await expect(page.locator("#f-consent")).toBeVisible();
    await expect(page.locator('a[href="kebijakan-privasi.html"]').first()).toBeVisible();
  });

  test("formulir kontak dapat dikirim pada Mode Demo (v1.6)", async ({ page }) => {
    await page.goto("/kontak.html");
    await page.fill("#f-nama", "Uji Otomatis");
    await page.fill("#f-wa", "081234567890");
    await page.fill("#f-email", "uji.otomatis@example.com");
    await page.fill("#f-deskripsi", "Saya membutuhkan aplikasi kasir untuk toko retail saya.");
    await page.check("#f-consent");
    await page.click('#inq-form button[type="submit"]');
    await expect(page.locator("#inq-success")).toBeVisible({ timeout: 15000 });
  });
});

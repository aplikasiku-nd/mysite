/* ============================================================
   APLIKASIKU.ND — tests/admin.spec.js (v1.5)
   Uji alur admin pada Mode Demo — menutup regresi lama
   "edit aplikasi tidak tersimpan":
     login demo -> edit aplikasi -> simpan -> perubahan tampil
     di tabel admin DAN di katalog publik.
   Plus: validator terpusat menolak kombinasi tidak sah.
   ============================================================ */
const { test, expect } = require("@playwright/test");

const DEMO_EMAIL = "admin@aplikasiku.nd";
const DEMO_PASS = "demo1234";

async function loginDemo(page) {
  await page.goto("/login.html");
  await page.fill("#l-email", DEMO_EMAIL);
  await page.fill("#l-pass", DEMO_PASS);
  await page.click('#login-form button[type="submit"]');
  await page.waitForURL(/admin\.html/, { timeout: 15000 });
}

test.describe("APLIKASIKU.ND — admin mode demo", () => {
  test("login demo, edit aplikasi, perubahan tersimpan & tampil di katalog", async ({ page }) => {
    await loginDemo(page);

    /* buka seksi manajemen aplikasi */
    await page.goto("/admin.html#/aplikasi");
    await expect(page.locator("#ap-table table").first()).toBeVisible({ timeout: 15000 });

    const newName = "Uji Edit v15 " + Date.now();

    /* edit aplikasi pertama pada tabel */
    await page.locator("#ap-table [data-edit]").first().click();
    const modal = page.locator(".modal-overlay.is-open");
    await expect(modal).toBeVisible();
    await modal.locator("#f-name").fill(newName);
    await modal.locator("[data-save]").click();

    /* toast sukses + tabel ter-refresh memuat nama baru */
    await expect(page.locator(".toast--success").first()).toContainText("Aplikasi diperbarui", { timeout: 10000 });
    await expect(page.locator("#ap-table")).toContainText(newName, { timeout: 10000 });

    /* katalog publik menampilkan nama baru — bukti data tersimpan
       di data layer (bukan hanya di memori modal) */
    await page.goto("/katalog.html?q=" + encodeURIComponent(newName));
    await expect(page.locator(".app-card__title").first()).toContainText(newName, { timeout: 15000 });
  });

  test("validator terpusat menolak harga 0 pada tipe Sekali Bayar", async ({ page }) => {
    await loginDemo(page);
    await page.goto("/admin.html#/aplikasi");
    await expect(page.locator("#ap-table table").first()).toBeVisible({ timeout: 15000 });

    await page.locator("#ap-table [data-edit]").first().click();
    const modal = page.locator(".modal-overlay.is-open");
    await expect(modal).toBeVisible();
    await modal.locator("#f-pricing").selectOption("sekali_bayar");
    await modal.locator("#f-price").fill("0");
    await modal.locator("[data-save]").click();

    await expect(page.locator(".toast--error").first()).toContainText("Harga belum diisi", { timeout: 10000 });
    await expect(modal).toBeVisible(); /* modal tetap terbuka — tidak ada yang tersimpan */
  });
});

const { test, expect } = require("@playwright/test");

async function isolateDemo(page) {
  const DEMO_CFG = "window.APLIKASIKU_CONFIG={APP_VERSION:'1.12.1',SUPABASE_URL:'',SUPABASE_ANON_KEY:'',STORAGE_BUCKET:'media',DEFAULT_WHATSAPP:'6281214447790',SITE_URL:'',TURNSTILE_SITE_KEY:'',DEMO_ADMIN_EMAIL:'admin@aplikasiku.nd',DEMO_ADMIN_PASSWORD:'demo1234'};window.APLIKASIKU_MODE=(window.APLIKASIKU_CONFIG.SUPABASE_URL&&window.APLIKASIKU_CONFIG.SUPABASE_ANON_KEY)?'supabase':'demo';";
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    return url.origin === "http://localhost:8901" ? route.continue() : route.abort();
  });
  await page.route("**/js/config.js*", route => route.fulfill({contentType: "application/javascript", body: DEMO_CFG}));
}

test.beforeEach(async ({page}) => { await isolateDemo(page); });
async function edit(page) {
  await page.goto("login.html");
  await page.fill("#l-email", "admin@aplikasiku.nd");
  await page.fill("#l-pass", "demo1234");
  await page.click("#login-form button[type=submit]");
  await page.waitForURL("**/admin.html");
  await page.click('[data-sec="aplikasi"]');
  await page.locator("#ap-table [data-edit]").first().click();
  await expect(page.locator("#a-form")).toBeVisible();
}
test("Regresi: edit aplikasi tersimpan dan tampil di katalog", async ({page}) => {
  await edit(page);
  const name = "Aplikasi Regresi QA";
  await page.fill("#f-name", name);
  await page.selectOption("#f-pricing", "gratis");
  await page.fill("#f-price", "0");
  await page.selectOption("#f-status", "Tersedia");
  await page.click("[data-save]");
  await expect(page.locator("#a-form")).toHaveCount(0);
  await expect(page.locator("#ap-table")).toContainText(name);
  await page.goto("katalog.html");
  await page.fill("#search-input", name);
  await expect(page.locator(".app-card").filter({hasText:name})).toBeVisible();
});
test("Regresi: harga nol Sekali Bayar ditolak", async ({page}) => {
  await edit(page);
  await page.selectOption("#f-pricing", "sekali_bayar");
  await page.fill("#f-price", "0");
  await page.click("[data-save]");
  await expect(page.locator(".toast--error")).toContainText("Harga belum diisi");
  await expect(page.locator("#a-form")).toBeVisible();
});
test("Regresi: formulir kontak tersimpan pada Mode Demo", async ({page}) => {
  await page.goto("kontak.html");
  await page.fill("#f-nama", "Penguji Regresi QA");
  await page.fill("#f-wa", "081234567890");
  await page.fill("#f-email", "qa@example.test");
  await page.selectOption("#f-jenis", "custom");
  await page.fill("#f-deskripsi", "Permintaan fiktif untuk pengujian lokal.");
  await page.check("#f-consent");
  await page.click('#inq-form button[type="submit"]');
  await expect(page.locator("#inq-success")).toBeVisible();
  const saved = await page.evaluate(async () => (await window.DB.getInquiries()).some(x => x.full_name === "Penguji Regresi QA"));
  expect(saved).toBe(true);
});

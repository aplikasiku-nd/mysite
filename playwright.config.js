/* ============================================================
   APLIKASIKU.ND — playwright.config.js (standar QA-001)
   Situs ini statis: server uji cukup python3 -m http.server.
   Jalankan: npm install && npx playwright install chromium
             npx playwright test
   ============================================================ */
const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "tests",
  testMatch: ["**/standar.spec.js", "**/regresi.spec.js"],
  reporter: [["list"], ["html", { open: "never" }]],
  timeout: 90000, /* CDN font/supabase-js di jaringan lambat dapat menunda domcontentloaded */
  navigationTimeout: 90000,
  expect: { timeout: 10000 },
  workers: 1, /* satu server http kecil — uji berurutan agar stabil & deterministik */
  retries: process.env.CI ? 2 : 1, /* jaringan lokal/CI kadang tercekat — retry mencegah hasil palsu */
  use: {
    baseURL: "http://localhost:8901",
    headless: true,
    serviceWorkers: "block",
    trace: "retain-on-failure",
    viewport: { width: 1280, height: 800 }
  },
  webServer: {
    command: "python3 -m http.server 8901",
    port: 8901,
    timeout: 20000,
    reuseExistingServer: true
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } }
  ]
});

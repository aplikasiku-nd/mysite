/* ============================================================
   APLIKASIKU.ND — playwright.config.js (standar QA-001)
   Situs ini statis: server uji cukup python3 -m http.server.
   Jalankan: npm install && npx playwright install chromium
             npx playwright test
   ============================================================ */
const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "tests",
  timeout: 30000,
  expect: { timeout: 10000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: "http://localhost:8901",
    headless: true,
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

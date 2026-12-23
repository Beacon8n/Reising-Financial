// Browser tests run against a private copy of the preview server on this Mac only.
const { defineConfig } = require("@playwright/test");
const PORT = 4174;
process.env.BASE_URL = "http://127.0.0.1:" + PORT;

module.exports = defineConfig({
  testDir: "tests",
  testMatch: "*.spec.js",
  timeout: 90000,
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: process.env.BASE_URL, browserName: "chromium" },
  webServer: {
    command: "node server.js",
    env: { PORT: String(PORT), HOST: "127.0.0.1" },
    url: process.env.BASE_URL,
    reuseExistingServer: false
  },
  projects: [
    { name: "phone-360", use: { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true } },
    { name: "desktop", use: { viewport: { width: 1280, height: 860 } } }
  ]
});

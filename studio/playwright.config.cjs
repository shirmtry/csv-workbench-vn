const { defineConfig } = require("@playwright/test");
module.exports = defineConfig({
  testDir: "./e2e",
  timeout: 30000,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: process.env.SITE_URL || "http://127.0.0.1:4314",
    headless: true,
    viewport: { width: 1440, height: 1000 },
  },
  webServer: process.env.SITE_URL
    ? undefined
    : {
        command: "node scripts/serve.cjs",
        port: 4314,
        reuseExistingServer: false,
      },
});

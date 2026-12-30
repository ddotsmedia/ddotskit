import { defineConfig } from "@playwright/test";

// CHROME_PATH runs Chromium only, for machines that cannot download Playwright's browsers.
const chrome = process.env.CHROME_PATH;

export default defineConfig({
  testDir: "e2e",
  outputDir: "results",
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: "http://localhost:4180" },
  webServer: { command: "node scripts/serve.mjs out 4180", url: "http://localhost:4180", timeout: 15_000 },
  projects: chrome
    ? [{ name: "chromium", use: { browserName: "chromium", launchOptions: { executablePath: chrome } } }]
    : (["chromium", "firefox", "webkit"] as const).map((browserName) => ({ name: browserName, use: { browserName } })),
});

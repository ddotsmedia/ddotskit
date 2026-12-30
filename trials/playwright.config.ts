import { defineConfig } from "@playwright/test";

// CHROME_PATH runs Chromium only, for machines that cannot download Playwright's browsers.
const chrome = process.env.CHROME_PATH;

export default defineConfig({
  testDir: "browser",
  outputDir: "results",
  use: { baseURL: "http://localhost:4173" },
  webServer: { command: "node ../apps/web/scripts/serve.mjs site/out 4173", url: "http://localhost:4173", timeout: 15_000 },
  projects: chrome
    ? [{ name: "chromium", use: { browserName: "chromium", launchOptions: { executablePath: chrome } } }]
    : (["chromium", "firefox", "webkit"] as const).map((browserName) => ({ name: browserName, use: { browserName } })),
});

import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against the production build (`npm run test:e2e` builds first).
 * The server runs on 127.0.0.1:3100 with an isolated DATA_DIR so tests never touch ./data.
 */
const PORT = 3100;
const baseURL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    locale: "ne-NP",
    timezoneId: "Asia/Kathmandu",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    // Read-only suites run in parallel against the seeded database.
    { name: "desktop", testIgnore: /data\.spec\.ts$/, use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 860 } } },
    { name: "mobile", testIgnore: /data\.spec\.ts$/, use: { ...devices["Pixel 7"] } },
    // Data-changing tests (profile, demo removal, backup/restore) run afterwards, one at a time.
    {
      name: "data",
      testMatch: /data\.spec\.ts$/,
      dependencies: ["desktop", "mobile"],
      fullyParallel: false,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 860 } },
    },
  ],
  webServer: {
    command: `npx next start -H 127.0.0.1 -p ${PORT}`,
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { DATA_DIR: "./data-e2e", LOG_LEVEL: "warn" },
  },
});

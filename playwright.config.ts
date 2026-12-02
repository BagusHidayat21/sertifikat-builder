import { defineConfig, devices } from "@playwright/test";

/**
 * Smoke tests against a production build. See docs/TESTING.md.
 *
 * - Default: builds and starts the app on port 3100 (needs .env.local with Supabase values).
 * - E2E_BASE_URL=https://... runs against an already running server instead (no build).
 * - E2E_CERT_NO=<certificate number> enables the test for a real, existing certificate.
 */
const PORT = 3100;
const externalBaseUrl = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "line" : "list",
  use: {
    baseURL: externalBaseUrl ?? `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: externalBaseUrl
    ? undefined
    : {
        command: `npm run build && npm run start -- -p ${PORT}`,
        url: `http://localhost:${PORT}`,
        reuseExistingServer: !process.env.CI,
        timeout: 300_000,
      },
});

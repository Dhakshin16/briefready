import { defineConfig, devices } from "@playwright/test";

// End-to-end tests drive the real production build in Microsoft Edge (installed on
// Windows, so no browser download is needed). Run: npm run test:e2e
const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: `http://127.0.0.1:${PORT}`, channel: "msedge", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Edge"], channel: "msedge" }, testIgnore: /mobile\.spec\.ts/ },
    { name: "mobile", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, channel: "msedge" }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: {
    // Uses the last `next build`; test:e2e builds first. GEMINI_API_KEY is cleared so the
    // offline engine runs and no request ever leaves the machine.
    command: `npx next start -p ${PORT} -H 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}`,
    env: { GEMINI_API_KEY: "" },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});

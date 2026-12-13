import { defineConfig, devices } from "@playwright/test";

// Set PW_CHROMIUM to a Chromium binary when Playwright's own browser download isn't available (e.g. CI sandboxes).
const executablePath = process.env.PW_CHROMIUM || undefined;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:4173",
    trace: "off",
    permissions: ["clipboard-read", "clipboard-write"],
    launchOptions: { executablePath, args: ["--no-sandbox"] },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    // `--mode test` exposes window.__store for assertions; the build is otherwise identical to production.
    command: "vite build --mode test && vite preview --port 4173 --strictPort",
    url: "http://localhost:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});

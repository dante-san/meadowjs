import { defineConfig } from "@playwright/test";

// Uses the Chromium that Playwright installs (npx playwright install chromium), the same everywhere.
// The pictures are drawn in software, so they come out the same on any graphics card.
export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  workers: 4,
  fullyParallel: true,
  timeout: 90_000,
  snapshotPathTemplate: "tests/shots/{arg}{ext}",
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.005, timeout: 60_000 } },
  use: {
    baseURL: "http://localhost:5180",
    launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
  },
  webServer: { command: "npm run dev", url: "http://localhost:5180/", reuseExistingServer: true },
});

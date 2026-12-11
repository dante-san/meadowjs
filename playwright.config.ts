import { defineConfig } from "@playwright/test";

// Uses the Edge already on a Windows computer; on GitHub, the Chromium that Playwright installs.
// The pictures are drawn in software, so they come out the same on any graphics card.
export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  workers: 2,
  timeout: 90_000,
  snapshotPathTemplate: "tests/shots/{arg}{ext}",
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.03, timeout: 60_000 } },
  use: {
    baseURL: "http://localhost:5180",
    channel: process.env.CI ? undefined : "msedge",
    launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
  },
  webServer: { command: "npm run dev", url: "http://localhost:5180/", reuseExistingServer: true },
});

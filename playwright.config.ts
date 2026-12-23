import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.mjs",
  workers: 1,
  timeout: 35000,
  expect: { timeout: 4500 },
  use: {
    actionTimeout: 5000,
    baseURL: "http://127.0.0.1:5193",
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "node serve.mjs",
    url: "http://127.0.0.1:5193",
    reuseExistingServer: false,
    env: { NOESIS_PORT: "5193", NOESIS_DATA: ":memory:" },
  },
});

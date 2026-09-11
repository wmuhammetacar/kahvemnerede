import { defineConfig } from "@playwright/test";

// Requires the disposable, database-disabled scripts/luuq-preview.mjs server.
export default defineConfig({
  testDir: "../tests/ui",
  outputDir: "../test-results/luuq-ui",
  workers: 1,
  retries: 0,
  timeout: 120000,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3108",
    serviceWorkers: "block",
    reducedMotion: "reduce",
    screenshot: "only-on-failure",
  },
});

import { defineConfig } from "@playwright/test";
import { assertTestDatabase } from "./test-db-guard";

assertTestDatabase();
if (new URL(process.env.DATABASE_URL!).port !== "5450" || new URL(process.env.DATABASE_URL!).hostname !== "localhost") throw new Error("LUUQ regression requires the verified local test DB on 5450");
process.env.E2E_BASE_URL = "http://localhost:3177";
export default defineConfig({
  testDir: "../tests/e2e",
  testIgnore: "**/display-connection-limit.spec.ts",
  globalSetup: "../tests/e2e/global-setup.ts",
  workers: 1, retries: 0, timeout: 60000, reporter: "list",
  outputDir: "../test-results/luuq-regression",
  use: { baseURL: process.env.E2E_BASE_URL, trace: "retain-on-failure" },
  webServer: {
    command: "pnpm exec next start --port 3177",
    cwd: process.cwd(),
    url: "http://localhost:3177/login",
    reuseExistingServer: false,
    env: { DATABASE_URL: process.env.DATABASE_URL!, SESSION_SECRET: "luuq-isolated-test-session-secret-only-107", APP_ORIGIN: "http://localhost:3177", NEXT_PUBLIC_APP_URL: "http://localhost:3177", UPLOAD_DIR: "/tmp/opencode/luuq-e2e-uploads", AUTH_SUBJECT_LIMIT: "1000", AUTH_GLOBAL_LIMIT: "100000" },
  },
});

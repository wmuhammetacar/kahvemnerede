import { defineConfig } from "vitest/config";
import path from "path";

// Integration tests hit a real PostgreSQL instance. They are excluded from the
// default `pnpm test` run and must be pointed at a *_test database through
// TEST_DATABASE_URL; scripts/test-db-guard.ts refuses production URLs.
export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    env: process.env.TEST_DATABASE_URL
      ? { DATABASE_URL: process.env.TEST_DATABASE_URL }
      : {},
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});

// Isolated end-to-end run: disposable PostgreSQL on 5450, migrations, seed,
// production build, then Playwright against scripts/luuq-e2e.config.ts.
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const root = process.cwd();
const DB_URL = "postgresql://kahvem:kahvem_test@localhost:5450/kahvemnerede_test?schema=public";
const COMPOSE = ["compose", "-p", "kahvem-e2e", "-f", "docker-compose.test.yml"];

function run(command, args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd: root, stdio: "inherit", env: { ...process.env, ...env } });
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

async function waitForDatabase(attempts = 60) {
  for (let i = 0; i < attempts; i++) {
    const code = await run("docker", [...COMPOSE, "exec", "-T", "postgres-test", "pg_isready", "-U", "kahvem", "-d", "kahvemnerede_test"]);
    if (code === 0) return true;
    await sleep(1000);
  }
  return false;
}

let code = 1;
try {
  if ((await run("docker", [...COMPOSE, "up", "-d", "--wait", "postgres-test"])) !== 0) throw new Error("test database failed to start");
  if (!(await waitForDatabase())) throw new Error("test database not ready");
  if ((await run("pnpm", ["exec", "prisma", "migrate", "deploy"], { DATABASE_URL: DB_URL })) !== 0) throw new Error("migrate deploy failed");
  if ((await run("pnpm", ["exec", "tsx", "scripts/test-seed.ts"], { DATABASE_URL: DB_URL })) !== 0) throw new Error("seed failed");
  if ((await run("pnpm", ["build"])) !== 0) throw new Error("build failed");
  code = await run("pnpm", ["exec", "playwright", "test", "--config", "scripts/luuq-e2e.config.ts"], { DATABASE_URL: DB_URL });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
} finally {
  await run("docker", [...COMPOSE, "down", "-v"]);
}
process.exit(code);

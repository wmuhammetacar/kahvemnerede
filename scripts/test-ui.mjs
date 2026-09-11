// Runs the isolated UI suite against the disposable, database-disabled preview
// server. Mirrors src into /tmp/opencode/luuq-preview, waits for readiness,
// runs Playwright, then shuts the server down.
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const root = process.cwd();

function run(command, args) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd: root, stdio: "inherit" });
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

async function waitFor(url, attempts = 60) {
  for (let i = 0; i < attempts; i++) {
    try {
      const response = await fetch(url);
      if (response.ok) return true;
    } catch {
      // server not ready yet
    }
    await sleep(500);
  }
  return false;
}

const syncCode = await run("node", ["scripts/luuq-preview.mjs", "--sync"]);
if (syncCode !== 0) process.exit(syncCode);

const server = spawn("node", ["scripts/luuq-preview.mjs"], { cwd: root, stdio: "inherit" });
const ready = await waitFor("http://127.0.0.1:3108/login");
if (!ready) {
  console.error("UI preview server did not become ready");
  server.kill();
  process.exit(1);
}

const code = await run("pnpm", ["exec", "playwright", "test", "--config", "scripts/luuq-ui.config.ts"]);
server.kill();
process.exit(code);

import { prisma } from "./prisma";

let lastPrune = 0;
const PRUNE_INTERVAL_MS = 60 * 60 * 1000;

// Best-effort cleanup of expired auth rows. Throttled per process, so it is safe
// to call on every login without adding a delete to each request. Never blocks
// authentication on maintenance.
export async function pruneAuthData(now = Date.now()): Promise<void> {
  if (now - lastPrune < PRUNE_INTERVAL_MS) return;
  lastPrune = now;
  try {
    await Promise.all([
      prisma.session.deleteMany({ where: { expiresAt: { lt: new Date(now) } } }),
      prisma.loginAttempt.deleteMany({ where: { expiresAt: { lt: new Date(now) } } }),
    ]);
  } catch {
    // Maintenance failures must never surface to the caller.
  }
}

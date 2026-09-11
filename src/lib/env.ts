import { isAbsolute } from "node:path";

const WEAK_SECRETS = new Set([
  "change-me",
  "change-me-in-production",
  "change-me-in-production-please",
  "your-secret-here",
  "secret",
  "password",
  "super-secret",
  "jwt-secret",
  "test",
  "dev",
  "development",
  "admin",
  "changeme",
]);

let validated = false;

export function validateProductionEnv() {
  if (validated) return;
  validated = true;

  // `next build` runs with NODE_ENV=production but has no runtime secrets; the
  // real checks run when the standalone server boots.
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  if (process.env.NODE_ENV === "production") {
    const secret = process.env.SESSION_SECRET ?? "";
    if (!secret || secret.length < 32) {
      console.error(
        "\n\nFATAL: SESSION_SECRET is missing or too short in production.\n" +
          "Set a strong SESSION_SECRET (>=32 chars) in your environment.\n\n"
      );
      process.exit(1);
    }
    if (WEAK_SECRETS.has(secret.toLowerCase())) {
      console.error(
        "\n\nFATAL: SESSION_SECRET is a known weak/default value in production.\n" +
          "Set a strong, unique SESSION_SECRET in your environment.\n\n"
      );
      process.exit(1);
    }

    const origin = process.env.APP_ORIGIN ?? "";
    let validOrigin = false;
    try {
      const url = new URL(origin);
      validOrigin = (url.protocol === "http:" || url.protocol === "https:") &&
        url.pathname === "/" && !url.search && !url.hash;
    } catch {
      validOrigin = false;
    }
    if (!validOrigin) {
      console.error(
        "\n\nFATAL: APP_ORIGIN must be the full public http(s) origin in production,\n" +
          "for example https://takip.example.com (no path, query or trailing slash).\n\n"
      );
      process.exit(1);
    }

    const uploadDir = process.env.UPLOAD_DIR ?? "";
    if (!isAbsolute(uploadDir)) {
      console.error(
        "\n\nFATAL: UPLOAD_DIR must be an absolute persistent path outside public/ in production.\n" +
          "Logo uploads are disabled until it is configured.\n\n"
      );
      process.exit(1);
    }
  }
}

import { chromium } from "@playwright/test";
import path from "path";

const BASE = "http://localhost:3080";
const DIR = path.join(import.meta.dirname ?? __dirname, "..", "screenshots", "after");
const SLUG = "yldz-kahve-merkez-406f8c52cdcc811f";

async function main() {
  const fs = await import("fs");
  fs.mkdirSync(DIR, { recursive: true });

  const browser = await chromium.launch({ headless: true });

  async function loginAndNavigate(
    viewport: { width: number; height: number },
    email: string,
    password: string,
    targetUrl: string
  ) {
    const ctx = await browser.newContext({ viewport });
    const page = await ctx.newPage();
    // Login via API cookie injection
    await page.goto(BASE);
    await page.evaluate(async ({ email, password }) => {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Login failed: " + (await res.text()));
    }, { email, password });
    // Navigate to target
    await page.goto(`${BASE}${targetUrl}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    return { ctx, page };
  }

  // 1. Login desktop
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/login`);
    await page.waitForSelector('input[type="email"]', { timeout: 10000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(DIR, "01-login-desktop.png"), fullPage: true });
    await ctx.close();
  }

  // 2. Login mobile
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/login`);
    await page.waitForSelector('input[type="email"]', { timeout: 10000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(DIR, "02-login-mobile.png"), fullPage: true });
    await ctx.close();
  }

  // 3-6. Cashier panel
  {
    const { ctx, page } = await loginAndNavigate(
      { width: 1366, height: 768 },
      "kasiyer@yildizkahve.com",
      "Ks2026!Pilot",
      "/panel"
    );
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(DIR, "03-cashier-empty-1366.png"), fullPage: true });

    // Add orders
    for (const num of ["501", "502", "503"]) {
      const input = page.locator("#order-input");
      await input.fill(num);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(800);
    }
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(DIR, "04-cashier-waiting-1366.png"), fullPage: true });

    // Mark one as READY
    const hazirBtn = page.locator('button:has-text("HAZIR")').first();
    if (await hazirBtn.count() > 0) {
      await hazirBtn.click();
      await page.waitForTimeout(1000);
    }
    await page.screenshot({ path: path.join(DIR, "05-cashier-ready-1366.png"), fullPage: true });
    await ctx.close();
  }

  // 6. Cashier tablet
  {
    const { ctx, page } = await loginAndNavigate(
      { width: 1024, height: 768 },
      "kasiyer@yildizkahve.com",
      "Ks2026!Pilot",
      "/panel"
    );
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(DIR, "06-cashier-tablet.png"), fullPage: true });
    await ctx.close();
  }

  // 7. Customer track entry
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/b/${SLUG}/track`);
    await page.waitForSelector('input[inputmode="numeric"]', { timeout: 10000 });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(DIR, "07-track-entry-mobile.png"), fullPage: true });
    await ctx.close();
  }

  // 8. Customer track waiting
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/b/${SLUG}/track`);
    await page.waitForSelector('input[inputmode="numeric"]', { timeout: 10000 });
    await page.fill('input[inputmode="numeric"]', "501");
    await page.click('button[type="submit"]');
    await page.waitForURL("**/t/**", { timeout: 15000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: path.join(DIR, "08-track-waiting-mobile.png"), fullPage: true });
    await ctx.close();
  }

  // 9. Customer track ready
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/b/${SLUG}/track`);
    await page.waitForSelector('input[inputmode="numeric"]', { timeout: 10000 });
    await page.fill('input[inputmode="numeric"]', "502");
    await page.click('button[type="submit"]');
    await page.waitForURL("**/t/**", { timeout: 15000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: path.join(DIR, "09-track-ready-mobile.png"), fullPage: true });
    await ctx.close();
  }

  // 10. Display empty
  {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/b/${SLUG}/display`);
    await page.waitForTimeout(2000);
    await page.screenshot({ path: path.join(DIR, "10-display-empty-1920.png"), fullPage: true });
    await ctx.close();
  }

  // 11. History
  {
    const { ctx, page } = await loginAndNavigate(
      { width: 1440, height: 900 },
      "admin@yildizkahve.com",
      "Yk2026!Secure",
      "/panel/history"
    );
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(DIR, "11-history.png"), fullPage: true });
    await ctx.close();
  }

  // 12. Reports
  {
    const { ctx, page } = await loginAndNavigate(
      { width: 1440, height: 900 },
      "admin@yildizkahve.com",
      "Yk2026!Secure",
      "/panel/reports"
    );
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(DIR, "12-reports.png"), fullPage: true });
    await ctx.close();
  }

  // 13. Settings
  {
    const { ctx, page } = await loginAndNavigate(
      { width: 1440, height: 900 },
      "admin@yildizkahve.com",
      "Yk2026!Secure",
      "/panel/settings"
    );
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(DIR, "13-settings.png"), fullPage: true });
    await ctx.close();
  }

  // 14. Change password
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/change-password`);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(DIR, "14-change-password.png"), fullPage: true });
    await ctx.close();
  }

  await browser.close();
  console.log("BEFORE screenshots saved to", DIR);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

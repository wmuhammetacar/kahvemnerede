import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const business = { name: "LUUQ Coffee Roastery", logoUrl: null, primaryColor: "FOREST", trackingTitle: "Kahvenizin her adımından haberdar olun.", readyMessage: "Kahveniz teslim noktasında." };
const branch = { id: "b1", name: "Çukurambar", slug: "ritual", active: true, timezone: "Europe/Istanbul" };
const order = { id: "o1", customerName: "Ayşe Yılmaz", displayName: "Ayşe Y.", status: "READY", readyAt: new Date().toISOString(), createdAt: new Date().toISOString() };

async function mount(page: Page, route: string) {
  await page.addInitScript(() => {
    window.EventSource = class {
      url: string;
      onopen: EventSource["onopen"] = null;
      onerror: EventSource["onerror"] = null;
      onmessage: EventSource["onmessage"] = null;
      constructor(url: string) {
        this.url = url;
        setTimeout(() => {
          const stream = this as unknown as EventSource;
          stream.onopen?.(new Event("open"));
          stream.onmessage?.(new MessageEvent("message", {
            data: JSON.stringify(this.url.includes("track") ? { customerName: "Ayşe Yılmaz", status: "READY", branchSlug: "ritual" } : { orders: [order] }),
          }));
        }, 20);
      }
      close() {}
    } as unknown as typeof EventSource;
  });
  await page.route("**/api/**", async (request) => {
    const path = new URL(request.request().url()).pathname;
    const data =
      path === "/api/auth/me" ? { user: { id: "self", role: "ADMIN", branchId: branch.id, branchName: branch.name, branchSlug: branch.slug, business } }
      : path === "/api/admin/branches" ? { branches: [branch] }
      : path === "/api/admin/business" ? { business }
      : path === "/api/admin/staff" ? { staff: [{ id: "other", email: "kasiyer@example.test", role: "CASHIER", active: true, mustChangePassword: false, branch }] }
      : path.includes("/branding/") ? { business, branch }
      : path === "/api/history" ? { orders: [{ id: "o1", customerName: "Ayşe Yılmaz", createdAt: new Date().toISOString(), readyAt: new Date().toISOString(), completedAt: new Date().toISOString() }] }
      : path === "/api/track/fixture" ? { customerName: "Ayşe Yılmaz", status: "READY", branchSlug: "ritual", createdAt: new Date().toISOString(), readyAt: new Date().toISOString() }
      : path === "/api/orders" || path.startsWith("/api/b/") ? { orders: [order] }
      : path.includes("/reports/summary") ? { summary: { total: 12, completed: 9, active: 2, ready: 1, avgPreparationMs: 120000, avgPickupMs: 40000, avgTotalMs: 160000, longWaitCount: 0 }, hourly: Array.from({ length: 24 }, (_, hour) => ({ hour, count: 1 })), daily: [{ date: "2026-09-11", count: 12 }], branches: [{ branchId: branch.id, branchName: branch.name, total: 12, completed: 9, active: 2, ready: 1, avgPreparationMs: 120000 }] }
      : undefined;
    await request.fulfill(data ? { json: data } : { status: 418, json: { error: `Unconfigured: ${path}` } });
  });
  await page.route("https://api.qrserver.com/**", (request) => request.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="240" height="240" fill="#faf8f5"/></svg>' }));
  await page.goto(route);
}

const routes = ["/login", "/panel", "/panel/history", "/panel/settings", "/panel/branches", "/panel/staff", "/b/ritual/track", "/b/ritual/display", "/t/fixture"];

for (const route of routes) {
  test(`no serious accessibility violations on ${route}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await mount(page, route);
    await page.waitForTimeout(300);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    const serious = results.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""));
    expect(serious.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`)).toEqual([]);
  });
}

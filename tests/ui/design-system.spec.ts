import { test, expect, type Page } from "@playwright/test";

const business = { name: "LUUQ Coffee Roastery", logoUrl: null, primaryColor: "FOREST", trackingTitle: "Kahvenizin her adımından haberdar olun.", readyMessage: "Kahveniz teslim noktasında." };
const branch = { id: "b1", name: "Çukurambar", slug: "ritual", active: true, timezone: "Europe/Istanbul" };

// Isolated UI fixtures: never forward application requests to a database.
async function mount(page: Page, route: string) {
  await page.route("**/api/**", async request => {
    const path = new URL(request.request().url()).pathname;
    const data = path === "/api/auth/me" ? { user: { id: "self", role: "ADMIN", branchId: branch.id, branchName: branch.name, branchSlug: branch.slug, business } }
      : path === "/api/admin/branches" ? { branches: [branch] }
      : path === "/api/admin/business" ? { business }
      : path === "/api/admin/staff" ? { staff: [{ id: "other", email: "kasiyer@example.test", role: "CASHIER", active: true, mustChangePassword: true, branch }] }
      : path.includes("/branding/") ? { business, branch }
      : path.includes("/reports/summary") ? {
        summary: { total: 128, completed: 119, active: 6, ready: 3, avgPreparationMs: 184000, avgPickupMs: 42000, avgTotalMs: 226000, longWaitCount: 4 },
        hourly: Array.from({ length: 24 }, (_, hour) => ({ hour, count: hour > 7 && hour < 20 ? 18 - Math.abs(14 - hour) * 2 : 0 })),
        daily: [{ date: "2026-09-09", count: 93 }, { date: "2026-09-10", count: 128 }],
        branches: [{ branchId: branch.id, branchName: branch.name, total: 128, completed: 119, active: 6, ready: 3, avgPreparationMs: 184000 }],
      }
      : path === "/api/history" ? { orders: [{ id: "o1", customerName: "Abdurrahman Muhammed Uzunsoy", createdAt: new Date().toISOString(), readyAt: new Date().toISOString(), completedAt: new Date().toISOString() }] }
      : undefined;
    await request.fulfill(data ? { json: data } : { status: 418, json: { error: `Unconfigured fixture: ${path}` } });
  });
  await page.route("https://api.qrserver.com/**", request => request.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="240" height="240" fill="#faf8f5"/><text x="28" y="120" fill="#382a24">QR preview fixture</text></svg>' }));
  await page.goto(route);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

for (const width of [390, 768, 1440]) {
  test(`shared surfaces remain readable and contained at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    for (const route of ["/login", "/change-password", "/panel/history", "/panel/reports", "/panel/branches", "/panel/staff", "/panel/settings", "/b/ritual/track", "/missing-design-page"]) {
      await mount(page, route);
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), route).toBe("dark");
      if (route.startsWith("/panel/")) {
        await expect(page.locator('.panel-navigation a[aria-current="page"]')).toHaveCount(1);
        await expect(page.locator(".page-heading h1")).toBeVisible();
      }
      if (route === "/panel/staff") await expect(page.getByText("kasiyer@example.test")).toBeVisible();
      if (route === "/panel/settings") await expect(page.getByLabel("İşletme adı", { exact: true })).toBeVisible();
      if (route === "/panel/reports") await expect(page.getByRole("group", { name: "Rapor dönemi" }).getByRole("button", { pressed: true })).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route).toBe(true);
      const tooSmall = await page.locator("main").locator("button:visible, input:visible:not([type=checkbox]), select:visible").evaluateAll(elements => elements.filter(element => element.getBoundingClientRect().height < 44).map(element => element.outerHTML));
      expect(tooSmall, `${route}: touch targets`).toEqual([]);
      await page.screenshot({ path: info.outputPath(`${route.replaceAll("/", "_")}-${width}.png`), fullPage: true });
      await page.unrouteAll({ behavior: "wait" });
    }
    expect(errors).toEqual([]);
  });
}

test("branch editor and staff controls use the same keyboard-accessible form vocabulary", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mount(page, "/panel/branches");
  await page.getByRole("button", { name: "+ Yeni Şube" }).click();
  const name = page.getByLabel("Şube Adı", { exact: true });
  await expect(name).toBeFocused();
  await name.fill("Bahçeşehir");
  await expect(page.getByLabel("Bağlantı adı (slug)")).toHaveValue("bahcesehir");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Bağlantı adı (slug)")).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "İptal", exact: true }).click();
  await expect(name).toHaveCount(0);
});

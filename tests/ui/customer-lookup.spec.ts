import { test, expect } from "@playwright/test";

for (const width of [390, 768]) {
  test(`name lookup validates, recovers and offers separate same-name orders at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    let lookups = 0;
    await page.route("**/api/**", async route => {
      const path = new URL(route.request().url()).pathname;
      if (path.includes("/branding/")) return route.fulfill({ json: { business: { name: "LUUQ" }, branch: { name: "Demo" } } });
      if (path === "/api/b/ritual/track") {
        lookups++;
        expect(route.request().postDataJSON()).toEqual({ customerName: "İPEK IŞIK" });
        if (lookups === 1) return route.fulfill({ status: 404, json: { error: "Bu ad soyadla aktif sipariş bulunamadı." } });
        return route.fulfill({ json: { orders: [
          { id: "one", customerName: "İpek Işık", trackingToken: "first", status: "WAITING", createdAt: "2026-09-11T10:05:00Z" },
          { id: "two", customerName: "İpek Işık", trackingToken: "second", status: "READY", createdAt: "2026-09-11T10:10:00Z" },
        ] } });
      }
      return route.fulfill({ status: 418, json: {} });
    });
    await page.goto("/b/ritual/track");
    const input = page.getByLabel("Adınız soyadınız");
    await input.fill("İpek");
    await input.press("Enter");
    await expect(page.locator("#track-error")).toContainText("Adınızı ve soyadınızı");
    expect(lookups).toBe(0);
    await input.fill("  İPEK   IŞIK ");
    await input.press("Enter");
    await expect(page.locator("#track-error")).toContainText("aktif sipariş bulunamadı");
    await expect(input).toBeFocused();
    await page.getByRole("button", { name: "Siparişimi bul" }).click();
    const results = page.getByRole("region", { name: "Eşleşen siparişler" });
    await expect(results.getByRole("link")).toHaveCount(2);
    await expect(results.getByRole("link").first()).toHaveAttribute("href", "/t/first?branch=ritual");
    await expect(results.getByRole("link").last()).toHaveAttribute("href", "/t/second?branch=ritual");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("one matching full name goes directly to its tracking link", async ({ page }) => {
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.includes("/branding/")) return route.fulfill({ json: { business: { name: "LUUQ" }, branch: { name: "Demo" } } });
    if (path === "/api/b/ritual/track") return route.fulfill({ json: { orders: [{ id: "one", customerName: "Ayşe Yılmaz", trackingToken: "first", status: "WAITING", createdAt: "2026-09-11T10:05:00Z" }] } });
    return route.fulfill({ status: 404, json: { error: "Fixture" } });
  });
  await page.goto("/b/ritual/track");
  await page.getByLabel("Adınız soyadınız").fill("Ayşe Yılmaz");
  await page.locator("form").evaluate(form => (form as HTMLFormElement).requestSubmit());
  await expect(page).toHaveURL(/\/t\/first\?branch=ritual$/);
});

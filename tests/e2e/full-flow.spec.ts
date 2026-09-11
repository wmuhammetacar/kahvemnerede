import { test, expect } from "@playwright/test";

const name = "Ayşe Yılmaz";

async function login(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.waitForSelector('input[type="email"]');
  await page.fill('input[type="email"]', "admin@kahvem.com");
  await page.fill('input[type="password"]', "password123");
  await page.click('button[type="submit"]');
  await page.waitForURL("**/panel", { timeout: 15000 });
}

test.describe("Full Order Flow", () => {
  test("complete flow by customer name", async ({ page }) => {
    await login(page);

    const orderInput = page.locator("#order-input");
    await expect(orderInput).toBeVisible({ timeout: 10000 });

    await orderInput.fill(name);
    await page.locator('button:has-text("Sipariş Oluştur")').click();

    await expect(page.locator(".order-customer strong", { hasText: name })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("Hazırlanıyor", { exact: true })).toBeVisible();
    await expect(orderInput).toHaveValue("");

    const customerPage = await page.context().newPage();
    await customerPage.goto("/b/ana-sube/track");
    await customerPage.waitForSelector("#track-input");
    await customerPage.fill("#track-input", name);
    await customerPage.locator('button:has-text("Siparişimi bul")').click();
    await customerPage.waitForURL("**/t/**", { timeout: 15000 });
    await expect(customerPage.getByRole("heading", { name: "Hazırlanıyor", exact: true })).toBeVisible({ timeout: 15000 });
    await expect(customerPage.locator(".coffee-status-name")).toHaveText(name);

    await page.bringToFront();
    await expect(page.locator('button:has-text("Hazır")')).toBeVisible({ timeout: 10000 });
    await page.locator('button:has-text("Hazır")').first().click();

    await customerPage.bringToFront();
    await expect(customerPage.getByRole("heading", { name: "Hazır", exact: true })).toBeVisible({ timeout: 15000 });

    await page.bringToFront();
    await expect(page.locator('button:has-text("Teslim edildi")')).toBeVisible({ timeout: 10000 });
    await page.locator('button:has-text("Teslim edildi")').first().click();
    await expect(page.locator(".order-customer strong", { hasText: name })).not.toBeVisible({ timeout: 10000 });

    await page.goto("/panel/history");
    await expect(page.getByText(name, { exact: true })).toBeVisible({ timeout: 10000 });

    await customerPage.close();
  });
});

test.describe("Same-name Guests", () => {
  test("keeps two active orders for the same full name as separate rows", async ({ page }) => {
    await login(page);

    const orderInput = page.locator("#order-input");
    await orderInput.fill("Mehmet Ali Şahin");
    await page.locator('button:has-text("Sipariş Oluştur")').click();
    await expect(page.locator(".order-customer strong", { hasText: "Mehmet Ali Şahin" })).toHaveCount(1, { timeout: 15000 });

    await page.waitForTimeout(600);
    await orderInput.fill("Mehmet Ali Şahin");
    await page.locator('button:has-text("Sipariş Oluştur")').click();
    await expect(page.locator(".order-customer strong", { hasText: "Mehmet Ali Şahin" })).toHaveCount(2, { timeout: 15000 });

    for (const button of await page.locator('button:has-text("Hazır")').all()) {
      if (await button.isVisible()) await button.click().catch(() => {});
      await page.waitForTimeout(300);
    }
    for (const button of await page.locator('button:has-text("Teslim edildi")').all()) {
      if (await button.isVisible()) await button.click().catch(() => {});
      await page.waitForTimeout(300);
    }
    await expect(page.locator(".order-customer strong", { hasText: "Mehmet Ali Şahin" })).toHaveCount(0, { timeout: 10000 });
  });

  test("lets a guest choose between two same-name active orders", async ({ page }) => {
    await login(page);
    const orderInput = page.locator("#order-input");
    for (let i = 0; i < 2; i++) {
      await orderInput.fill("Zeynep Arslan");
      await page.locator('button:has-text("Sipariş Oluştur")').click();
      await page.waitForTimeout(600);
    }
    await expect(page.locator(".order-customer strong", { hasText: "Zeynep Arslan" })).toHaveCount(2, { timeout: 15000 });

    const customerPage = await page.context().newPage();
    await customerPage.goto("/b/ana-sube/track");
    await customerPage.waitForSelector("#track-input");
    await customerPage.fill("#track-input", "  ZEYNEP   ARSLAN ");
    await customerPage.locator('button:has-text("Siparişimi bul")').click();
    const results = customerPage.getByRole("region", { name: "Eşleşen siparişler" });
    await expect(results.getByRole("link")).toHaveCount(2, { timeout: 10000 });
    await results.getByRole("link").first().click();
    await customerPage.waitForURL("**/t/**", { timeout: 15000 });
    await expect(customerPage.locator(".coffee-status-name")).toHaveText("Zeynep Arslan");

    await page.bringToFront();
    for (const button of await page.locator('button:has-text("Hazır")').all()) {
      if (await button.isVisible()) await button.click().catch(() => {});
      await page.waitForTimeout(300);
    }
    for (const button of await page.locator('button:has-text("Teslim edildi")').all()) {
      if (await button.isVisible()) await button.click().catch(() => {});
      await page.waitForTimeout(300);
    }
    await customerPage.close();
  });
});

test.describe("Ready Undo", () => {
  test("can undo ready within undo window", async ({ page }) => {
    await login(page);

    const orderInput = page.locator("#order-input");
    await orderInput.fill("Elif Demir");
    await page.locator('button:has-text("Sipariş Oluştur")').click();
    await expect(page.locator(".order-customer strong", { hasText: "Elif Demir" })).toBeVisible({ timeout: 15000 });

    await page.locator('button:has-text("Hazır")').first().click();
    await expect(page.getByText("Hazır", { exact: true }).first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('button:has-text("Geri al")')).toBeVisible({ timeout: 10000 });

    await page.locator('button:has-text("Geri al")').click();
    await expect(page.getByText("Hazırlanıyor", { exact: true })).toBeVisible({ timeout: 10000 });

    await page.locator('button:has-text("Hazır")').first().click();
    await expect(page.locator('button:has-text("Teslim edildi")')).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole("button", { name: "Elif Demir siparişini geri al" })).toBeVisible();
    await page.waitForTimeout(8500);
    await expect(page.getByRole("button", { name: "Elif Demir siparişini geri al" })).not.toBeVisible();
    await page.locator('button:has-text("Teslim edildi")').first().click();
    await expect(page.locator(".order-customer strong", { hasText: "Elif Demir" })).not.toBeVisible({ timeout: 10000 });
  });
});

test.describe("Display Page", () => {
  test("shows only READY orders by name in realtime", async ({ page, context }) => {
    const displayPage = await context.newPage();
    await displayPage.goto("/b/ana-sube/display");
    await expect(displayPage.getByRole("heading", { name: "HAZIR SİPARİŞLER" })).toBeVisible({ timeout: 15000 });

    await login(page);

    const orderInput = page.locator("#order-input");
    await orderInput.fill("Deniz Çelik");
    await page.locator('button:has-text("Sipariş Oluştur")').click();
    await expect(page.locator(".order-customer strong", { hasText: "Deniz Çelik" })).toBeVisible({ timeout: 15000 });

    await displayPage.bringToFront();
    await expect(displayPage.locator(".display-tile-name", { hasText: "Deniz Ç." })).not.toBeVisible({ timeout: 3000 });

    await page.bringToFront();
    await page.locator('button:has-text("Hazır")').first().click();

    await displayPage.bringToFront();
    await expect(displayPage.locator(".display-tile-name", { hasText: "Deniz Ç." })).toBeVisible({ timeout: 15000 });

    await page.bringToFront();
    await expect(page.locator('button:has-text("Teslim edildi")')).toBeVisible({ timeout: 10000 });
    await page.locator('button:has-text("Teslim edildi")').first().click();

    await displayPage.bringToFront();
    await expect(displayPage.locator(".display-tile-name", { hasText: "Deniz Ç." })).not.toBeVisible({ timeout: 10000 });

    await displayPage.close();
  });
});

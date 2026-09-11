import { test, expect, type Page } from "@playwright/test";

async function login(page: Page) {
  await page.goto("/login");
  await page.waitForSelector('input[type="email"]');
  await page.fill('input[type="email"]', "admin@kahvem.com");
  await page.fill('input[type="password"]', "password123");
  await page.click('button[type="submit"]');
  await page.waitForURL("**/panel", { timeout: 15000 });
}

async function createOrder(page: Page, name: string) {
  const orderInput = page.locator("#order-input");
  await orderInput.fill(name);
  await page.locator('button:has-text("Sipariş Oluştur")').click();
  await expect(page.locator(".order-customer strong", { hasText: name }).first()).toBeVisible({ timeout: 15000 });
  await expect(orderInput).toHaveValue("");
}

const readyButton = (page: Page, name: string) => page.getByRole("button", { name: `${name} siparişi hazır` });
const completeButton = (page: Page, name: string) => page.getByRole("button", { name: `${name} siparişi teslim edildi` });
const undoButton = (page: Page, name: string) => page.getByRole("button", { name: `${name} siparişini geri al` });

test.describe("Full Order Flow", () => {
  test("complete flow by customer name", async ({ page }) => {
    await login(page);
    const name = "Ayla Yıldız";
    await createOrder(page, name);

    const customerPage = await page.context().newPage();
    await customerPage.goto("/b/ana-sube/track");
    await customerPage.waitForSelector("#track-input");
    await customerPage.fill("#track-input", name);
    await customerPage.locator('button:has-text("Siparişimi bul")').click();
    await customerPage.waitForURL("**/t/**", { timeout: 15000 });
    await expect(customerPage.getByRole("heading", { name: "Hazırlanıyor", exact: true })).toBeVisible({ timeout: 15000 });
    await expect(customerPage.locator(".coffee-status-name")).toHaveText(name);

    await page.bringToFront();
    await readyButton(page, name).click();

    await customerPage.bringToFront();
    await expect(customerPage.getByRole("heading", { name: "Hazır", exact: true })).toBeVisible({ timeout: 15000 });

    await page.bringToFront();
    await completeButton(page, name).click();
    await expect(page.locator(".order-customer strong", { hasText: name })).not.toBeVisible({ timeout: 10000 });

    await page.goto("/panel/history");
    await expect(page.getByText(name, { exact: true }).first()).toBeVisible({ timeout: 10000 });
    await customerPage.close();
  });
});

test.describe("Same-name Guests", () => {
  test("keeps two active orders for the same full name as separate rows", async ({ page }) => {
    await login(page);
    const name = "Mehmet Ali Şahin";
    await createOrder(page, name);
    await page.waitForTimeout(700);
    await createOrder(page, name);
    await expect(page.locator(".order-customer strong", { hasText: name })).toHaveCount(2);

    for (let i = 0; i < 2; i++) {
      await readyButton(page, name).first().click();
      await page.waitForTimeout(300);
    }
    for (let i = 0; i < 2; i++) {
      await completeButton(page, name).first().click();
      await page.waitForTimeout(300);
    }
    await expect(page.locator(".order-customer strong", { hasText: name })).toHaveCount(0, { timeout: 10000 });
  });

  test("lets a guest choose between two same-name active orders", async ({ page }) => {
    await login(page);
    const name = "Zeynep Arslan";
    await createOrder(page, name);
    await page.waitForTimeout(700);
    await createOrder(page, name);
    await expect(page.locator(".order-customer strong", { hasText: name })).toHaveCount(2);

    const customerPage = await page.context().newPage();
    await customerPage.goto("/b/ana-sube/track");
    await customerPage.waitForSelector("#track-input");
    await customerPage.fill("#track-input", "  ZEYNEP   ARSLAN ");
    await customerPage.locator('button:has-text("Siparişimi bul")').click();
    const results = customerPage.getByRole("region", { name: "Eşleşen siparişler" });
    await expect(results.getByRole("link")).toHaveCount(2, { timeout: 10000 });
    await results.getByRole("link").first().click();
    await customerPage.waitForURL("**/t/**", { timeout: 15000 });
    await expect(customerPage.locator(".coffee-status-name")).toHaveText(name);

    await page.bringToFront();
    for (let i = 0; i < 2; i++) {
      await readyButton(page, name).first().click();
      await page.waitForTimeout(300);
    }
    for (let i = 0; i < 2; i++) {
      await completeButton(page, name).first().click();
      await page.waitForTimeout(300);
    }
    await customerPage.close();
  });
});

test.describe("Ready Undo", () => {
  test("can undo ready within undo window", async ({ page }) => {
    await login(page);
    const name = "Elif Demir";
    await createOrder(page, name);

    await readyButton(page, name).click();
    await expect(undoButton(page, name)).toBeVisible({ timeout: 10000 });

    await undoButton(page, name).click();
    await expect(page.getByRole("region", { name: "Bekleyen" }).locator(".order-customer strong", { hasText: name })).toBeVisible({ timeout: 10000 });

    await readyButton(page, name).click();
    await expect(completeButton(page, name)).toBeVisible({ timeout: 10000 });
    await page.waitForTimeout(8500);
    await expect(undoButton(page, name)).not.toBeVisible();
    await completeButton(page, name).click();
    await expect(page.locator(".order-customer strong", { hasText: name })).not.toBeVisible({ timeout: 10000 });
  });
});

test.describe("Display Page", () => {
  test("shows only READY orders by name in realtime", async ({ page, context }) => {
    const displayPage = await context.newPage();
    await displayPage.goto("/b/ana-sube/display");
    await expect(displayPage.getByRole("heading", { name: "HAZIR SİPARİŞLER" })).toBeVisible({ timeout: 15000 });

    await login(page);
    const name = "Deniz Çelik";
    await createOrder(page, name);

    await displayPage.bringToFront();
    await expect(displayPage.locator(".display-tile-name", { hasText: "Deniz Ç." })).not.toBeVisible({ timeout: 3000 });

    await page.bringToFront();
    await readyButton(page, name).click();

    await displayPage.bringToFront();
    await expect(displayPage.locator(".display-tile-name", { hasText: "Deniz Ç." })).toBeVisible({ timeout: 15000 });

    await page.bringToFront();
    await completeButton(page, name).click();

    await displayPage.bringToFront();
    await expect(displayPage.locator(".display-tile-name", { hasText: "Deniz Ç." })).not.toBeVisible({ timeout: 10000 });

    await displayPage.close();
  });
});

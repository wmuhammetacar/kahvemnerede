import { test, expect, type Page } from "@playwright/test";

const name = "Özge Güneş";
const readyButton = (page: Page) => page.getByRole("button", { name: `${name} siparişi hazır` });
const completeButton = (page: Page) => page.getByRole("button", { name: `${name} siparişi teslim edildi` });

test.describe("Cross-Tenant Isolation", () => {
  test("branch A orders invisible to branch B", async ({ page }) => {
    await page.goto("/login");
    await page.waitForSelector('input[type="email"]');
    await page.fill('input[type="email"]', "admin@kahvem.com");
    await page.fill('input[type="password"]', "password123");
    await page.click('button[type="submit"]');
    await page.waitForURL("**/panel", { timeout: 15000 });

    const orderInput = page.locator("#order-input");
    await orderInput.fill(name);
    await page.locator('button:has-text("Sipariş Oluştur")').click();
    await expect(page.locator(".order-customer strong", { hasText: name })).toBeVisible({ timeout: 15000 });

    const displayA = await page.context().newPage();
    await displayA.goto("/b/ana-sube/display");
    await expect(displayA.getByRole("heading", { name: "HAZIR SİPARİŞLER" })).toBeVisible({ timeout: 10000 });

    await page.bringToFront();
    await readyButton(page).click();

    await displayA.bringToFront();
    await expect(displayA.locator(".display-tile-name", { hasText: "Özge G." })).toBeVisible({ timeout: 15000 });

    // Unknown slug must never leak branch A orders.
    const displayB = await page.context().newPage();
    await displayB.goto("/b/olmayan-sube/display");
    await expect(displayB.locator(".display-tile-name", { hasText: "Özge G." })).not.toBeVisible({ timeout: 10000 });

    const trackWrongBranch = await page.context().newPage();
    await trackWrongBranch.goto("/b/olmayan-sube/track");
    await trackWrongBranch.waitForSelector("#track-input");
    await trackWrongBranch.fill("#track-input", name);
    await trackWrongBranch.locator('button:has-text("Siparişimi bul")').click();
    await expect(trackWrongBranch.getByText("Şube bulunamadı")).toBeVisible({ timeout: 10000 });

    const trackCorrectBranch = await page.context().newPage();
    await trackCorrectBranch.goto("/b/ana-sube/track");
    await trackCorrectBranch.waitForSelector("#track-input");
    await trackCorrectBranch.fill("#track-input", name);
    await trackCorrectBranch.locator('button:has-text("Siparişimi bul")').click();
    await trackCorrectBranch.waitForURL("**/t/**", { timeout: 15000 });
    await expect(trackCorrectBranch.getByRole("heading", { name: "Hazır", exact: true })).toBeVisible({ timeout: 10000 });

    await page.bringToFront();
    await completeButton(page).click();

    await displayA.close();
    await displayB.close();
    await trackWrongBranch.close();
    await trackCorrectBranch.close();
  });
});

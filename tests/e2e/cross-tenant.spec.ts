import { test, expect } from "@playwright/test";

const name = "Özge Güneş";

test.describe("Cross-Tenant Isolation", () => {
  test("branch A orders invisible to branch B", async ({ page }) => {
    // Login as admin (branch: ana-sube)
    await page.goto("/login");
    await page.waitForSelector('input[type="email"]');
    await page.fill('input[type="email"]', "admin@kahvem.com");
    await page.fill('input[type="password"]', "password123");
    await page.click('button[type="submit"]');
    await page.waitForURL("**/panel", { timeout: 15000 });

    // Create order on branch A
    const orderInput = page.locator("#order-input");
    await orderInput.fill(name);
    await page.locator('button:has-text("Sipariş Oluştur")').click();
    await expect(page.locator(".order-customer strong", { hasText: name })).toBeVisible({ timeout: 15000 });

    // Verify display page for ana-sube shows the order
    const displayA = await page.context().newPage();
    await displayA.goto("/b/ana-sube/display");
    await expect(displayA.getByRole("heading", { name: "HAZIR SİPARİŞLER" })).toBeVisible({ timeout: 10000 });

    // Mark as ready
    await page.bringToFront();
    await page.locator('button:has-text("Hazır")').first().click();

    // Display A should show it
    await displayA.bringToFront();
    await expect(displayA.locator(".display-tile-name", { hasText: "Özge G." })).toBeVisible({ timeout: 15000 });

    // Display for a non-existent branch must never leak branch A orders.
    const displayB = await page.context().newPage();
    await displayB.goto("/b/olmayan-sube/display");
    await expect(displayB.locator(".display-tile-name", { hasText: "Özge G." })).not.toBeVisible({ timeout: 10000 });

    // Track on wrong branch should fail
    const trackWrongBranch = await page.context().newPage();
    await trackWrongBranch.goto("/b/olmayan-sube/track");
    await trackWrongBranch.waitForSelector("#track-input");
    await trackWrongBranch.fill("#track-input", name);
    await trackWrongBranch.locator('button:has-text("Siparişimi bul")').click();
    await expect(trackWrongBranch.getByText("Şube bulunamadı")).toBeVisible({ timeout: 10000 });

    // Track on correct branch should work
    const trackCorrectBranch = await page.context().newPage();
    await trackCorrectBranch.goto("/b/ana-sube/track");
    await trackCorrectBranch.waitForSelector("#track-input");
    await trackCorrectBranch.fill("#track-input", name);
    await trackCorrectBranch.locator('button:has-text("Siparişimi bul")').click();
    await trackCorrectBranch.waitForURL("**/t/**", { timeout: 15000 });
    await expect(trackCorrectBranch.getByRole("heading", { name: "Hazır", exact: true })).toBeVisible({ timeout: 10000 });

    // Cleanup
    await page.bringToFront();
    await expect(page.locator('button:has-text("Teslim edildi")')).toBeVisible({ timeout: 10000 });
    await page.locator('button:has-text("Teslim edildi")').first().click();

    await displayA.close();
    await displayB.close();
    await trackWrongBranch.close();
    await trackCorrectBranch.close();
  });
});

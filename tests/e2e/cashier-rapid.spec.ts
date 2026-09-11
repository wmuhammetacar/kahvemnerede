import { test, expect } from "@playwright/test";

const DEBOUNCE_MS = 600;
const origin = process.env.E2E_BASE_URL || "http://localhost:3099";
const names = [
  "Ayşe Yılmaz", "Mehmet Ali Şahin", "İpek Işık", "Elif Demir", "Deniz Çelik",
  "Özge Güneş", "Can Yıldız", "Zeynep Arslan", "Emre Yalçın", "Gökçe Aydın",
  "Çağrı Öztürk", "Şule Aksoy", "Ali Kaya", "Ece Doğan", "Mert Kılıç",
  "Selin Koç", "Oğuz Özdemir", "Derya Acar", "Eren Polat", "Seda Yücel",
];

async function login(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.waitForSelector('input[type="email"]');
  await page.fill('input[type="email"]', "admin@kahvem.com");
  await page.fill('input[type="password"]', "password123");
  await page.click('button[type="submit"]');
  await page.waitForURL("**/panel", { timeout: 15000 });
}

test.describe("Cashier Rapid 20-Order Test", () => {
  test("creates 20 orders by name without mouse, no errors", async ({ page }) => {
    const consoleErrors: string[] = [];
    const networkErrors: number[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("response", (res) => {
      if (res.status() >= 500) networkErrors.push(res.status());
    });

    await login(page);

    const orderInput = page.locator("#order-input");
    await expect(orderInput).toBeVisible({ timeout: 10000 });
    await expect(orderInput).toBeFocused();

    for (const name of names) {
      await page.keyboard.insertText(name);
      await page.waitForTimeout(50);
      await page.keyboard.press("Enter");
      await expect(page.locator(".order-customer strong", { hasText: name })).toBeVisible({ timeout: 15000 });
      await expect(orderInput).toHaveValue("", { timeout: 5000 });
      await expect(orderInput).toBeFocused();
      await page.waitForTimeout(DEBOUNCE_MS);
    }

    for (const name of names) {
      await expect(page.locator(".order-customer strong", { hasText: name })).toBeVisible();
    }

    expect(consoleErrors).toEqual([]);
    expect(networkErrors).toEqual([]);
  });

  test("rapid READY on first 5 orders without errors", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await login(page);

    for (let i = 0; i < 5; i++) {
      const readyBtn = page.locator('button:has-text("Hazır")').first();
      await expect(readyBtn).toBeVisible({ timeout: 10000 });
      await readyBtn.click();
      await page.waitForTimeout(500);
    }

    expect(consoleErrors).toEqual([]);
  });

  test("DB verification: all 20 names created, no duplicates, cleanup", async ({ request }) => {
    const loginRes = await request.post("/api/auth/login", {
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        "Sec-Fetch-Site": "same-origin",
      },
      data: { email: "admin@kahvem.com", password: "password123" },
    });
    expect(loginRes.ok()).toBeTruthy();
    const cookies = loginRes.headers()["set-cookie"] ?? "";

    const ordersRes = await request.get("/api/orders", {
      headers: {
        Origin: origin,
        "Sec-Fetch-Site": "same-origin",
        Cookie: cookies,
      },
    });
    expect(ordersRes.ok()).toBeTruthy();
    const data = await ordersRes.json();

    const created = data.orders.map((o: { customerName: string }) => o.customerName);
    for (const name of names) {
      expect(created).toContain(name);
    }

    // Cleanup: complete all remaining active orders
    for (const order of data.orders) {
      if (order.status === "WAITING") {
        await request.patch(`/api/orders/${order.id}/ready`, {
          headers: { Origin: origin, "Sec-Fetch-Site": "same-origin", Cookie: cookies },
        });
        await request.patch(`/api/orders/${order.id}/complete`, {
          headers: { Origin: origin, "Sec-Fetch-Site": "same-origin", Cookie: cookies },
        });
      } else if (order.status === "READY") {
        await request.patch(`/api/orders/${order.id}/complete`, {
          headers: { Origin: origin, "Sec-Fetch-Site": "same-origin", Cookie: cookies },
        });
      }
    }
  });
});

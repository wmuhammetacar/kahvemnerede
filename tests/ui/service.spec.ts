import { test, expect, type Page } from "@playwright/test";

type Order = { id: string; customerName: string; displayName: string; status: string; createdAt: string; readyAt?: string };
const names = ["Ayşe Yılmaz", "Mehmet Ali Şahin", "İpek Işık", "Elif Demir", "Deniz Çelik", "Özge Güneş", "Can Yıldız", "Zeynep Arslan", "Emre Yalçın", "Gökçe Aydın", "Çağrı Öztürk", "Şule Aksoy", "Ali Kaya", "Ece Doğan", "Mert Kılıç", "Selin Koç", "Oğuz Özdemir", "Derya Acar", "Eren Polat", "Seda Yücel"];
const short = (full: string) => {
  const parts = full.split(" ");
  return parts.length < 2 ? full : `${parts[0]} ${parts[parts.length - 1][0]}.`;
};

async function fixture(page: Page, route: string, orders: Order[] = [], status = "WAITING") {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(({ orders, status }) => {
    const state = window as unknown as {
      disconnect: () => void;
      reconnect: () => void;
      fixtureOffline: boolean;
    };
    state.fixtureOffline = false;
    const streams = new Set<EventSource>();
    const snapshot = (stream: EventSource) => {
      const isDisplay = stream.url.includes("display");
      const payload = isDisplay
        ? orders.map(({ id, displayName, status, readyAt, createdAt }) => ({ id, displayName, status, readyAt, createdAt }))
        : orders;
      stream.onmessage?.(new MessageEvent("message", {
        data: JSON.stringify(stream.url.includes("track") ? { customerName: "İpek Işık", status, branchSlug: "ritual" } : { orders: payload }),
      }));
    };
    state.disconnect = () => {
      state.fixtureOffline = true;
      for (const stream of streams) stream.onerror?.(new Event("error"));
    };
    state.reconnect = () => {
      state.fixtureOffline = false;
      for (const stream of streams) { stream.onopen?.(new Event("open")); snapshot(stream); }
    };
    window.EventSource = class {
      url: string;
      onopen: EventSource["onopen"] = null;
      onerror: EventSource["onerror"] = null;
      onmessage: EventSource["onmessage"] = null;
      timer: ReturnType<typeof setTimeout>;
      constructor(url: string) {
        this.url = url;
        streams.add(this as unknown as EventSource);
        this.timer = setTimeout(() => {
          const stream = this as unknown as EventSource;
          if (state.fixtureOffline) stream.onerror?.(new Event("error"));
          else { stream.onopen?.(new Event("open")); snapshot(stream); }
        }, 50);
      }
      close() { clearTimeout(this.timer); streams.delete(this as unknown as EventSource); }
    } as unknown as typeof EventSource;
  }, { orders, status });
  await page.route("**/*", async intercepted => {
    const request = intercepted.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (url.origin !== "http://localhost:3108") {
      errors.push(`External request blocked: ${url.origin}`);
      return intercepted.abort();
    }
    if (path.startsWith("/api/")) {
      if (request.method() === "GET") {
        if (path === "/api/auth/me") return intercepted.fulfill({ json: { user: { id: "fixture", role: "CASHIER", branchId: "b1", branchSlug: "ritual", business: { name: "LUUQ Coffee Roastery" } } } });
        if (path === "/api/public/branding/ritual") return intercepted.fulfill({ json: { business: { name: "LUUQ Coffee Roastery" }, branch: { name: "Demo", slug: "ritual" } } });
        if (path === "/api/track/fixture") return intercepted.fulfill({ json: { customerName: "İpek Işık", status, branchSlug: "ritual" } });
        if (path === "/api/orders/summary") return intercepted.fulfill({ json: { total: orders.length, avgPreparationMs: null } });
        if (path === "/api/orders" || path === "/api/b/ritual/orders") {
          const wanted = url.searchParams.get("status");
          const selected = wanted ? orders.filter(order => order.status === wanted) : orders;
          const payload = path.startsWith("/api/b/")
            ? selected.map(({ id, displayName, status, readyAt, createdAt }) => ({ id, displayName, status, readyAt, createdAt }))
            : selected;
          return intercepted.fulfill({ json: { orders: payload } });
        }
      }
      if (path === "/api/orders" && request.method() === "POST") {
        await new Promise(resolve => setTimeout(resolve, 100));
        const payload = request.postDataJSON();
        expect(Object.keys(payload)).toEqual(["customerName"]);
        const { customerName } = payload;
        const order = { id: `created-${orders.length}`, customerName, displayName: short(customerName), status: "WAITING", createdAt: new Date().toISOString() };
        orders.push(order);
        return intercepted.fulfill({ status: 201, json: { order } });
      }
      errors.push(`Unexpected API blocked: ${request.method()} ${path}`);
      return intercepted.fulfill({ status: 418, json: { error: "Fixture only" } });
    }
    if (request.method() === "GET" && (path === route || path.startsWith("/_next/static/") || path.startsWith("/coffee/") || path === "/luuq-logo.png" || path === "/favicon.ico")) return intercepted.continue();
    errors.push(`Unexpected request blocked: ${path}`);
    return intercepted.abort();
  });
  await page.routeWebSocket("**/*", socket => {
    const url = new URL(socket.url());
    if (url.host === "localhost:3108" && ["/_next/hmr", "/_next/webpack-hmr"].includes(url.pathname)) socket.connectToServer();
    else { errors.push("Unexpected WebSocket blocked"); socket.close(); }
  });
  await page.goto(route);
  return errors;
}

test("cashier enters 20 full names and allows same-name guests using only keyboard", async ({ page }) => {
  const errors = await fixture(page, "/panel");
  const input = page.getByLabel("Müşterinin adı soyadı", { exact: true });
  await expect(page.locator(".coffee-catalog, .coffee-cart, .coffee-metrics")).toHaveCount(0);
  await expect(input).toBeFocused();
  for (const name of names) {
    await page.keyboard.insertText(name);
    await page.keyboard.press("Enter");
    await expect(input).toHaveValue("");
    await expect(input).toBeEnabled();
    await expect(input).toBeFocused();
    await page.waitForTimeout(600);
  }
  await page.keyboard.insertText(names[0]);
  await page.keyboard.press("Enter");
  await expect(input).toHaveValue("");
  await expect(page.locator(".order-customer strong").filter({ hasText: names[0] })).toHaveCount(2);
  await page.waitForTimeout(600);
  await page.keyboard.insertText("Ayşe");
  await page.keyboard.press("Enter");
  await expect(page.locator("#order-error")).toHaveText("Adınızı ve soyadınızı aralarında boşluk bırakarak girin.");
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("Ayşe");
  expect(errors).toEqual([]);
});

for (const width of [390, 768, 1366]) {
test(`30-order cashier keeps entry visible while queues scroll at ${width}px`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: width === 1366 ? 768 : 844 });
  const orders = Array.from({ length: 30 }, (_, i) => { const name = i === 29 ? "Abdurrahman Muhammed Uzunsoy" : names[i % names.length]; return { id: `o${i}`, customerName: name, displayName: short(name), status: i < 10 ? "READY" : "WAITING", createdAt: new Date(Date.now() - (i + 1) * 60000).toISOString() }; });
  const errors = await fixture(page, "/panel", orders);
  await expect(page.locator(".queue-row")).toHaveCount(30);
  await expect(page.locator(".queue-row--urgent")).not.toHaveCount(0);
  const waiting = page.getByRole("region", { name: "Bekleyen" });
  await expect(waiting.locator(".order-customer strong").first()).toHaveText("Abdurrahman Muhammed Uzunsoy");
  await waiting.evaluate(element => { element.scrollTop = element.scrollHeight; });
  await expect(page.locator("#order-input")).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (width > 600) expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
  await page.screenshot({ path: info.outputPath("cashier-30.png") });
  expect(errors).toEqual([]);
});
}

for (const status of ["WAITING", "READY"]) {
  test(`mobile ${status} explains lost live connection and recovers`, async ({ page }, info) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = await fixture(page, "/t/fixture", [], status);
    await expect(page.locator(".coffee-status-name")).toHaveText("İpek Işık");
    await expect(page.getByText(/Canlı bağlantı bekleniyor/)).toHaveCount(0);
    await page.evaluate(() => (window as unknown as { disconnect: () => void }).disconnect());
    await expect(page.getByRole("status").filter({ hasText: "Canlı bağlantı bekleniyor" })).toBeVisible();
    await expect(page.locator(".coffee-status-name")).toHaveText("İpek Işık");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath(`mobile-${status}-offline.png`) });
    await page.evaluate(() => (window as unknown as { reconnect: () => void }).reconnect());
    await expect(page.getByText(/Canlı bağlantı bekleniyor/)).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test("12 full names including duplicate names fit a 1920 pickup display", async ({ page }, info) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const orders = Array.from({ length: 12 }, (_, i) => ({ id: `o${i}`, customerName: names[i % 10], displayName: short(names[i % 10]), status: "READY", createdAt: new Date().toISOString() }));
  const errors = await fixture(page, "/b/ritual/display", orders);
  await expect(page.locator(".display-tile")).toHaveCount(12);
  await expect(page.locator(".display-tile-name").filter({ hasText: "Ayşe Y." })).toHaveCount(2);
  await expect(page.locator(".display-tile-name").filter({ hasText: "Mehmet Ş." })).toHaveCount(2);
  await expect(page.locator(".display-tile-name").filter({ hasText: "Yılmaz" })).toHaveCount(0);
  for (const tile of await page.locator(".display-tile").all()) await expect(tile).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("display-12.png") });
  expect(errors).toEqual([]);
});

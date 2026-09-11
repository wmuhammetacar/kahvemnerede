// MOCKED UI evidence only. Run after syncing the disposable luuq-preview server.
import { chromium, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const origin = 'http://localhost:3108';
const out = 'screenshots/gorev-107b';
const now = new Date('2026-09-09T11:30:00.000Z');
const business = { name: 'LUUQ Coffee Roastery', logoUrl: null, primaryColor: null, trackingTitle: null, readyMessage: null };
const branch = { id: 'b1', name: '\u00c7ukurambar', slug: 'ritual', active: true, timezone: 'Europe/Istanbul' };
const shots = [
  ['cashier-empty-1366x768', '/panel', 1366, 768, 'empty', 0],
  ['cashier-busy-1366x768', '/panel', 1366, 768, 'busy', 6],
  ['customer-waiting-390x844', '/t/fixture', 390, 844, 'waiting', 0],
  ['customer-ready-390x844', '/t/fixture', 390, 844, 'ready', 0],
  ['display-3-orders-1920x1080', '/b/ritual/display', 1920, 1080, 'display', 3],
  ['display-9-orders-1920x1080', '/b/ritual/display', 1920, 1080, 'display', 9],
];

await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true });
const results = [];
try {
  for (const [name, pathname, width, height, state, count] of shots) {
    const context = await browser.newContext({
      viewport: { width, height }, deviceScaleFactor: 1,
      locale: 'tr-TR', timezoneId: 'Europe/Istanbul', colorScheme: 'light',
      reducedMotion: 'reduce', serviceWorkers: 'block',
    });
    const result = { name, pathname, width, height, state, mocked: true, apiRequests: [], blocked: [], errors: [] };
    results.push(result);
    try {
      // Busy: two ready and four waiting, including normal, warning and urgent waits.
      const orders = Array.from({ length: count }, (_, i) => {
        const status = state === 'busy' && i >= 2 ? 'WAITING' : 'READY';
        return {
          id: `fixture-${i}`, orderNumber: String(184 + i), status,
          createdAt: new Date(now.getTime() - [4, 6, 2, 4, 7, 12, 8, 9, 10][i] * 60000).toISOString(),
          readyAt: status === 'READY' ? new Date(now.getTime() - (i + 1) * 30000).toISOString() : null,
        };
      });
      const tracking = { orderNumber: '184', status: state === 'waiting' ? 'WAITING' : 'READY', branchSlug: branch.slug };
      const streamPath = pathname === '/panel' ? '/api/events/orders'
        : state === 'display' ? '/api/b/ritual/display' : '/api/events/track/fixture';
      await context.addInitScript(({ streamPath, snapshot }) => {
        window.__fixtureStreams = [];
        window.Notification = class {
          static permission = 'default';
          static async requestPermission() { return 'denied'; }
        };
        window.EventSource = class extends EventTarget {
          static CONNECTING = 0;
          static OPEN = 1;
          static CLOSED = 2;
          readyState = 0;
          constructor(url) {
            super();
            this.url = new URL(url, location.href).href;
            if (new URL(this.url).pathname !== streamPath) throw new Error('Unexpected fixture SSE endpoint');
            this.timer = setTimeout(() => {
              this.readyState = 1;
              const opened = new Event('open');
              this.onopen?.(opened);
              this.dispatchEvent(opened);
              const message = new MessageEvent('message', { data: JSON.stringify(snapshot) });
              this.onmessage?.(message);
              this.dispatchEvent(message);
              window.__fixtureStreams.push(this.url);
            }, 80);
          }
          close() { clearTimeout(this.timer); this.readyState = 2; }
        };
      }, { streamPath, snapshot: pathname === '/t/fixture' ? tracking : { orders } });
      await context.route('**/*', async route => {
        const request = route.request();
        const url = new URL(request.url());
        const p = decodeURIComponent(url.pathname);
        if (url.origin !== origin) {
          result.blocked.push(`${request.method()} ${url.origin}${p}`);
          return route.abort('blockedbyclient');
        }
        if (p === '/api' || p.startsWith('/api/')) {
          result.apiRequests.push(`${request.method()} ${p}`);
          let data;
          if (request.method() === 'GET') {
            if (p === '/api/auth/me') data = { user: { id: 'fixture-cashier', role: 'CASHIER', mustChangePassword: false, branchId: branch.id, branchSlug: branch.slug, branchName: branch.name, business } };
            else if (p === '/api/public/branding/ritual') data = { business, branch };
            else if (p === '/api/orders' || p === '/api/b/ritual/orders') data = { orders };
            else if (p === '/api/track/fixture') data = tracking;
          }
          if (data !== undefined) return route.fulfill({ json: data });
          result.blocked.push(`${request.method()} ${p}`);
          return route.fulfill({ status: 418, json: { error: 'Blocked by isolated GOREV107B fixture' } });
        }
        // Only the selected document and local static assets may reach the preview.
        if (request.method() === 'GET' && (p === pathname || p.startsWith('/_next/static/') || p === '/luuq-logo.png' || p === '/favicon.ico')) return route.continue();
        result.blocked.push(`${request.method()} ${p}`);
        return route.abort('blockedbyclient');
      });
      // Permit only Next's local development HMR socket; no application sockets.
      await context.routeWebSocket('**/*', socket => {
        const url = new URL(socket.url());
        if (url.host === 'localhost:3108' && ['/_next/hmr', '/_next/webpack-hmr'].includes(url.pathname)) socket.connectToServer();
        else { result.blocked.push(`WS ${url.origin}${url.pathname}`); socket.close(); }
      });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      page.on('pageerror', error => result.errors.push(error.message));
      await page.clock.setFixedTime(now);
      await page.goto(`${origin}${pathname}`, { waitUntil: 'networkidle', timeout: 120000 });
      assert.equal(new URL(page.url()).pathname, pathname, 'Unexpected redirect');
      if (pathname === '/panel') {
        await expect(page.locator('#order-input')).toBeVisible();
        await expect(page.locator('.queue-row')).toHaveCount(count);
        if (state === 'empty') await expect(page.locator('.service-empty')).toBeVisible();
        else {
          await expect(page.locator('.queue-row--ready')).toHaveCount(2);
          await expect(page.locator('.queue-row--warning')).toHaveCount(1);
          await expect(page.locator('.queue-row--urgent')).toHaveCount(1);
        }
      } else if (state === 'display') {
        await expect(page.locator('.display-tile')).toHaveCount(count);
      } else {
        await expect(page.locator(`.customer-${state}`)).toBeVisible();
        await expect(page.getByText('#184', { exact: true })).toBeVisible();
      }
      await expect.poll(() => page.evaluate(() => window.__fixtureStreams.length)).toBeGreaterThan(0);
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map(image => image.decode()));
      });
      result.overflow = await page.evaluate(() => ({
        horizontal: document.documentElement.scrollWidth > innerWidth,
        vertical: document.documentElement.scrollHeight > innerHeight,
      }));
      // Exact viewport PNGs, not full-page images that conceal viewport overflow.
      await page.screenshot({ path: `${out}/${name}.png`, fullPage: false, animations: 'disabled', caret: 'hide', style: 'nextjs-portal { visibility: hidden !important; }' });
      assert.deepEqual(result.errors, [], 'Browser runtime errors');
      assert.deepEqual(result.blocked, [], 'Unexpected requests were blocked');
      assert.equal(result.overflow.horizontal, false, 'Horizontal overflow');
      result.passed = true;
    } catch (error) {
      result.passed = false;
      result.failure = error.message;
      process.exitCode = 1;
    } finally {
      await context.close();
    }
  }
} finally {
  await writeFile(`${out}/results.json`, `${JSON.stringify(results, null, 2)}\n`);
  await browser.close();
}
console.log(`GOREV107B: ${results.filter(r => r.passed).length}/6 captures passed; MOCKED UI evidence. Details: ${out}/results.json`);

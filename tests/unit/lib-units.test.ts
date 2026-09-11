import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  loginAttempt: { upsert: vi.fn(), deleteMany: vi.fn() },
  session: { deleteMany: vi.fn() },
  $queryRaw: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));

import { clientIp, consumeLoginIpBudget, consumeStreamConnectBudget } from "@/lib/security";
import { acquireDisplayConnection, releaseDisplayConnection, acquireOrderStream, acquireTrackStream, eventBus } from "@/lib/events";
import { pruneAuthData } from "@/lib/maintenance";
import { GET as health } from "@/app/api/health/route";

beforeEach(() => {
  vi.resetAllMocks();
  db.loginAttempt.upsert.mockResolvedValue({ count: 1, expiresAt: new Date(Date.now() + 60_000) });
  db.loginAttempt.deleteMany.mockResolvedValue({ count: 0 });
  db.session.deleteMany.mockResolvedValue({ count: 0 });
  db.$queryRaw.mockResolvedValue([{ "?column?": 1 }]);
});

describe("clientIp", () => {
  it("prefers the first forwarded entry", () => {
    expect(clientIp(new Request("http://x", { headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" } }))).toBe("1.2.3.4");
    expect(clientIp(new Request("http://x", { headers: { "x-real-ip": "9.9.9.9" } }))).toBe("9.9.9.9");
    expect(clientIp(new Request("http://x"))).toBe("unknown");
  });
});

describe("request budgets", () => {
  it("allows under the limit and rejects over it", async () => {
    await expect(consumeLoginIpBudget("1.2.3.4")).resolves.toBeUndefined();
    db.loginAttempt.upsert.mockResolvedValueOnce({ count: 999, expiresAt: new Date(Date.now() + 60_000) });
    await expect(consumeLoginIpBudget("1.2.3.4")).rejects.toThrow(/Too many/);
    db.loginAttempt.upsert.mockResolvedValueOnce({ count: 61, expiresAt: new Date(Date.now() + 60_000) });
    await expect(consumeStreamConnectBudget("1.2.3.4")).rejects.toThrow();
  });
});

describe("event bus and stream caps", () => {
  it("publishes only to subscribers of the channel", () => {
    const seen: string[] = [];
    const off = eventBus.subscribe("chan", (data) => seen.push(data));
    eventBus.publish("chan", "a");
    eventBus.publish("other", "b");
    off();
    eventBus.publish("chan", "c");
    expect(seen).toEqual(["a"]);
  });

  it("caps and releases display, order and track streams", () => {
    for (let i = 0; i < 20; i++) expect(acquireDisplayConnection("display-a")).toBe(true);
    expect(acquireDisplayConnection("display-a")).toBe(false);
    releaseDisplayConnection("display-a");
    expect(acquireDisplayConnection("display-a")).toBe(true);

    for (let i = 0; i < 5; i++) expect(acquireOrderStream("order-user")).toBe(true);
    expect(acquireOrderStream("order-user")).toBe(false);

    for (let i = 0; i < 5; i++) expect(acquireTrackStream("track-token")).toBe(true);
    expect(acquireTrackStream("track-token")).toBe(false);
  });
});

describe("pruneAuthData", () => {
  it("deletes expired rows once and stays best-effort", async () => {
    await pruneAuthData(Date.now());
    expect(db.session.deleteMany).toHaveBeenCalledTimes(1);
    expect(db.loginAttempt.deleteMany).toHaveBeenCalledTimes(1);
    // Throttled: a second immediate call is a no-op.
    await pruneAuthData(Date.now());
    expect(db.session.deleteMany).toHaveBeenCalledTimes(1);
  });
});

describe("health", () => {
  it("reports ok without disclosing internals", async () => {
    const response = await health();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("reports unavailable when the database fails", async () => {
    db.$queryRaw.mockRejectedValue(new Error("down"));
    const response = await health();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "unavailable" });
  });
});

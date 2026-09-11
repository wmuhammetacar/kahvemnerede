import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  db: {
    business: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    branch: { findMany: vi.fn(), findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    user: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn() },
    loginAttempt: { upsert: vi.fn() },
    auditLog: { create: vi.fn() },
  },
  auth: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: mocks.db }));
vi.mock("@/lib/auth", () => ({ requireAuth: mocks.auth }));

import { GET as branchesGet, POST as branchCreate } from "@/app/api/admin/branches/route";
import { PATCH as branchPatch } from "@/app/api/admin/branches/[id]/route";
import { GET as businessGet, PATCH as businessPatch } from "@/app/api/admin/business/route";
import { GET as staffGet, POST as staffCreate } from "@/app/api/admin/staff/route";

const admin = { id: "u1", role: "ADMIN", branchId: "b1" };
const request = (method = "GET", body?: unknown) =>
  new NextRequest("http://localhost/api/admin/x", {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { "content-type": "application/json" } }),
  });
const branchParams = { params: Promise.resolve({ id: "b2" }) };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.auth.mockResolvedValue(admin);
  mocks.db.business.findFirst.mockResolvedValue({ id: "biz1" });
  mocks.db.business.findUnique.mockResolvedValue({ id: "biz1" });
  mocks.db.branch.findMany.mockResolvedValue([{ id: "b1", name: "Merkez", slug: "merkez", active: true }]);
  mocks.db.loginAttempt.upsert.mockResolvedValue({ count: 1, expiresAt: new Date(Date.now() + 60_000) });
  mocks.db.auditLog.create.mockResolvedValue({});
});

describe("admin branches", () => {
  it("lists branches for the caller's business", async () => {
    const response = await branchesGet(request());
    expect(response.status).toBe(200);
    expect((await response.json()).branches).toHaveLength(1);
  });

  it("rejects cashiers", async () => {
    mocks.auth.mockResolvedValue({ ...admin, role: "CASHIER" });
    expect((await branchesGet(request())).status).toBe(403);
    expect((await branchCreate(request("POST", { name: "X" }))).status).toBe(403);
  });

  it("creates a branch and rejects a duplicate slug", async () => {
    mocks.db.branch.findUnique.mockResolvedValueOnce(null);
    mocks.db.branch.create.mockResolvedValue({ id: "b2", name: "Yeni", slug: "yeni", active: true });
    expect((await branchCreate(request("POST", { name: "Yeni", slug: "yeni" }))).status).toBe(201);
    mocks.db.branch.findUnique.mockResolvedValueOnce({ id: "b2" });
    expect((await branchCreate(request("POST", { name: "Yeni", slug: "yeni" }))).status).toBe(409);
  });

  it("rejects an empty name and oversized payloads", async () => {
    expect((await branchCreate(request("POST", { name: "" }))).status).toBe(400);
    const huge = new NextRequest("http://localhost/api/admin/branches", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "x".repeat(20_000) }),
    });
    expect((await branchCreate(huge)).status).toBe(413);
  });

  it("renames a branch and rejects slug changes", async () => {
    mocks.db.branch.findFirst.mockResolvedValue({ id: "b2", businessId: "biz1" });
    mocks.db.branch.update.mockResolvedValue({ id: "b2", name: "Yeni 2", slug: "yeni", active: true });
    expect((await branchPatch(request("PATCH", { name: "Yeni 2" }), branchParams)).status).toBe(200);
    expect((await branchPatch(request("PATCH", { slug: "x" }), branchParams)).status).toBe(409);
  });

  it("returns 404 for a branch outside the business", async () => {
    mocks.db.branch.findFirst.mockResolvedValue(null);
    expect((await branchPatch(request("PATCH", { name: "X" }), branchParams)).status).toBe(404);
  });
});

describe("admin business", () => {
  it("reads and updates business settings", async () => {
    mocks.db.business.findFirst.mockResolvedValueOnce({ id: "biz1", name: "A", slug: "a", active: true });
    expect((await businessGet(request())).status).toBe(200);
    mocks.db.business.findFirst.mockResolvedValueOnce({ id: "biz1" });
    mocks.db.business.update.mockResolvedValue({ id: "biz1", name: "B" });
    const updated = await businessPatch(request("PATCH", { name: "B" }));
    expect(updated.status).toBe(200);
    expect((await updated.json()).business.name).toBe("B");
  });

  it("rejects invalid settings", async () => {
    mocks.db.business.findFirst.mockResolvedValue({ id: "biz1" });
    expect((await businessPatch(request("PATCH", { primaryColor: "NEON" }))).status).toBe(400);
  });

  it("hides business when none is found", async () => {
    mocks.db.business.findFirst.mockResolvedValue(null);
    expect((await businessGet(request())).status).toBe(404);
  });
});

describe("admin staff", () => {
  it("lists staff in the business", async () => {
    mocks.db.user.findMany.mockResolvedValue([{ id: "u2", email: "c@x.com", role: "CASHIER", active: true, mustChangePassword: true, createdAt: new Date(), branch: { id: "b1", name: "Merkez", slug: "merkez" } }]);
    const response = await staffGet(request());
    expect(response.status).toBe(200);
    expect((await response.json()).staff[0].email).toBe("c@x.com");
  });

  it("creates staff in an owned branch and rejects a foreign branch", async () => {
    mocks.db.branch.findFirst.mockResolvedValueOnce({ id: "b1", businessId: "biz1", active: true });
    mocks.db.user.findUnique.mockResolvedValue(null);
    mocks.db.user.create.mockResolvedValue({ id: "u3", email: "new@x.com", role: "CASHIER", active: true, mustChangePassword: true, branch: { id: "b1", name: "Merkez", slug: "merkez" } });
    const created = await staffCreate(request("POST", { email: "new@x.com", password: "TempPass123", role: "CASHIER", branchId: "b1" }));
    expect(created.status).toBe(201);
    expect((await created.json()).user.mustChangePassword).toBe(true);

    mocks.db.branch.findFirst.mockResolvedValueOnce(null);
    expect((await staffCreate(request("POST", { email: "new2@x.com", password: "TempPass123", role: "CASHIER", branchId: "foreign" }))).status).toBe(400);
  });

  it("rejects a duplicate email and weak passwords", async () => {
    mocks.db.branch.findFirst.mockResolvedValue({ id: "b1", businessId: "biz1", active: true });
    mocks.db.user.findUnique.mockResolvedValue({ id: "u2" });
    expect((await staffCreate(request("POST", { email: "dup@x.com", password: "TempPass123", role: "CASHIER", branchId: "b1" }))).status).toBe(409);
    expect((await staffCreate(request("POST", { email: "x@x.com", password: "weak", role: "CASHIER", branchId: "b1" }))).status).toBe(400);
  });
});

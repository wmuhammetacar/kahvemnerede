import { test, expect, type APIRequestContext } from "@playwright/test";

const origin = process.env.E2E_BASE_URL || "http://localhost:3177";
const sameOrigin = { Origin: origin, "Sec-Fetch-Site": "same-origin" };

async function login(request: APIRequestContext, email: string, password = "password123") {
  const response = await request.post("/api/auth/login", { headers: sameOrigin, data: { email, password } });
  expect(response.ok(), `login ${email}`).toBeTruthy();
}

test.describe("health and auth session", () => {
  test("health endpoint reports database availability", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.ok()).toBeTruthy();
    expect(await response.json()).toMatchObject({ status: "ok", db: "ok" });
  });

  test("logout revokes the session", async ({ request }) => {
    await login(request, "admin@test.com");
    expect((await request.get("/api/auth/me", { headers: sameOrigin })).status()).toBe(200);
    expect((await request.post("/api/auth/logout", { headers: sameOrigin })).ok()).toBeTruthy();
    expect((await request.get("/api/auth/me", { headers: sameOrigin })).status()).toBe(401);
  });

  test("wrong password never returns a session", async ({ request }) => {
    const response = await request.post("/api/auth/login", {
      headers: sameOrigin,
      data: { email: "admin@test.com", password: "wrong-password" },
    });
    expect(response.status()).toBe(401);
  });
});

test.describe("admin APIs and tenant isolation", () => {
  test("business settings can be read and updated", async ({ request }) => {
    await login(request, "admin@test.com");
    const before = await (await request.get("/api/admin/business", { headers: sameOrigin })).json();
    const original = before.business.name;
    const updated = await request.patch("/api/admin/business", { headers: sameOrigin, data: { name: "E2E Business" } });
    expect(updated.ok()).toBeTruthy();
    expect((await updated.json()).business.name).toBe("E2E Business");
    const restored = await request.patch("/api/admin/business", { headers: sameOrigin, data: { name: original } });
    expect((await restored.json()).business.name).toBe(original);
  });

  test("branch create, rename and deactivate round-trips", async ({ request }) => {
    // Use business A so the reports fixture in business B keeps its branch count.
    await login(request, "admin@kahvem.com");
    const slug = "e2e-temp-branch";
    const created = await request.post("/api/admin/branches", { headers: sameOrigin, data: { name: "E2E Şube", slug } });
    expect([201, 409]).toContain(created.status());
    const list = await (await request.get("/api/admin/branches", { headers: sameOrigin })).json();
    const branch = list.branches.find((b: { slug: string }) => b.slug === slug);
    expect(branch).toBeTruthy();

    const renamed = await request.patch(`/api/admin/branches/${branch.id}`, { headers: sameOrigin, data: { name: "E2E Şube 2" } });
    expect(renamed.ok()).toBeTruthy();
    expect((await renamed.json()).branch.name).toBe("E2E Şube 2");

    const disabled = await request.patch(`/api/admin/branches/${branch.id}`, { headers: sameOrigin, data: { active: false } });
    expect(disabled.ok()).toBeTruthy();
    expect((await disabled.json()).branch.active).toBe(false);
  });

  test("branch slug cannot be changed", async ({ request }) => {
    await login(request, "admin@test.com");
    const list = await (await request.get("/api/admin/branches", { headers: sameOrigin })).json();
    const branch = list.branches[0];
    const response = await request.patch(`/api/admin/branches/${branch.id}`, { headers: sameOrigin, data: { slug: "new-slug" } });
    expect(response.status()).toBe(409);
  });

  test("staff create, assign and disable round-trips", async ({ request }) => {
    await login(request, "admin@test.com");
    const email = `e2e-staff-${Date.now()}@test.com`;
    const list = await (await request.get("/api/admin/branches", { headers: sameOrigin })).json();
    const branchId = list.branches.find((b: { slug: string }) => b.slug === "van-avm").id;

    const created = await request.post("/api/admin/staff", {
      headers: sameOrigin,
      data: { email, password: "TempPass123", role: "CASHIER", branchId },
    });
    expect(created.status()).toBe(201);
    const person = (await created.json()).user;
    expect(person.mustChangePassword).toBe(true);

    const disabled = await request.patch(`/api/admin/staff/${person.id}`, { headers: sameOrigin, data: { active: false } });
    expect(disabled.ok()).toBeTruthy();
    expect((await disabled.json()).user.active).toBe(false);
  });

  test("cashier cannot reach admin APIs", async ({ request }) => {
    await login(request, "cashier@test.com");
    expect((await request.get("/api/admin/business", { headers: sameOrigin })).status()).toBe(403);
    expect((await request.get("/api/admin/staff", { headers: sameOrigin })).status()).toBe(403);
    expect((await request.post("/api/admin/branches", { headers: sameOrigin, data: { name: "X" } })).status()).toBe(403);
  });

  test("a business cannot modify another business's branch", async ({ request }) => {
    await login(request, "admin@kahvem.com");
    const branchesA = await (await request.get("/api/admin/branches", { headers: sameOrigin })).json();
    const foreignBranchId = branchesA.branches[0].id;
    await request.post("/api/auth/logout", { headers: sameOrigin });

    await login(request, "admin@test.com");
    const response = await request.patch(`/api/admin/branches/${foreignBranchId}`, { headers: sameOrigin, data: { name: "Hacked" } });
    expect(response.status()).toBe(404);
  });

  test("staff list never crosses the tenant boundary", async ({ request }) => {
    await login(request, "admin@test.com");
    const staff = await (await request.get("/api/admin/staff", { headers: sameOrigin })).json();
    const emails = staff.staff.map((s: { email: string }) => s.email);
    expect(emails).not.toContain("admin@kahvem.com");
  });
});

test.describe("public lookup budget", () => {
  test("repeated name lookups are throttled", async ({ request }) => {
    const statuses: number[] = [];
    for (let i = 0; i < 25; i++) {
      const response = await request.post("/api/b/iskele/track", { headers: sameOrigin, data: { customerName: "E2E Kullanıcı" } });
      statuses.push(response.status());
      if (response.status() === 429) break;
    }
    expect(statuses).toContain(429);
  });
});

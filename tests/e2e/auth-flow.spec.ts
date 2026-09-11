import { test, expect } from "@playwright/test";

const origin = process.env.E2E_BASE_URL || "http://localhost:3177";
const sameOrigin = { Origin: origin, "Sec-Fetch-Site": "same-origin" };

test("forced password change, new session and revocation on disable", async ({ playwright }) => {
  const admin = await playwright.request.newContext({ baseURL: origin });
  const staff = await playwright.request.newContext({ baseURL: origin });
  const login = (context: typeof admin, email: string, password: string) =>
    context.post("/api/auth/login", { headers: sameOrigin, data: { email, password } });

  try {
    expect((await login(admin, "admin@test.com", "password123")).ok()).toBeTruthy();
    const branches = await (await admin.get("/api/admin/branches", { headers: sameOrigin })).json();
    const branchId = branches.branches.find((branch: { slug: string }) => branch.slug === "van-avm").id;

    const email = `e2e-auth-${Date.now()}@test.com`;
    const created = await admin.post("/api/admin/staff", {
      headers: sameOrigin,
      data: { email, password: "TempPass123", role: "CASHIER", branchId },
    });
    expect(created.status()).toBe(201);
    const personId = (await created.json()).user.id;

    const firstLogin = await login(staff, email, "TempPass123");
    expect(firstLogin.ok()).toBeTruthy();
    expect((await firstLogin.json()).user.mustChangePassword).toBe(true);

    // Operational routes stay closed until the forced change is completed.
    expect((await staff.get("/api/orders", { headers: sameOrigin })).status()).toBe(403);

    const changed = await staff.post("/api/auth/change-password", {
      headers: sameOrigin,
      data: { currentPassword: "TempPass123", newPassword: "NewPass123" },
    });
    expect(changed.ok()).toBeTruthy();

    const me = await staff.get("/api/auth/me", { headers: sameOrigin });
    expect(me.status()).toBe(200);
    expect((await me.json()).user.mustChangePassword).toBe(false);

    // The old password no longer works.
    const stale = await login(staff, email, "TempPass123");
    expect(stale.status()).toBe(401);

    // Disabling the account revokes its live session.
    const disabled = await admin.patch(`/api/admin/staff/${personId}`, { headers: sameOrigin, data: { active: false } });
    expect(disabled.ok()).toBeTruthy();
    expect((await staff.get("/api/auth/me", { headers: sameOrigin })).status()).toBe(401);
  } finally {
    await admin.dispose();
    await staff.dispose();
  }
});

import { describe, it, expect } from "vitest";
import { customerNameKey, formatDisplayName } from "@/lib/customer-name";
import {
  loginSchema,
  orderCreateSchema,
  trackSchema,
} from "@/lib/validations";

describe("loginSchema", () => {
  it("accepts valid email and password", () => {
    const result = loginSchema.safeParse({
      email: "test@example.com",
      password: "password123",
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid email", () => {
    const result = loginSchema.safeParse({
      email: "not-an-email",
      password: "password123",
    });
    expect(result.success).toBe(false);
  });

  it("rejects empty password", () => {
    const result = loginSchema.safeParse({
      email: "test@example.com",
      password: "",
    });
    expect(result.success).toBe(false);
  });
});

describe("orderCreateSchema", () => {
  it.each(["Ayşe Yılmaz", "İpek Işık", "Mehmet Ali Şahin", "Jean-Luc O’Neill", "李 小龍"])("accepts full name %s", customerName => {
    const result = orderCreateSchema.safeParse({ customerName });
    expect(result.success).toBe(true);
  });

  it("trims whitespace", () => {
    const result = orderCreateSchema.safeParse({ customerName: "  Ayşe   Yılmaz  " });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.customerName).toBe("Ayşe Yılmaz");
    }
  });

  it("rejects empty string", () => {
    const result = orderCreateSchema.safeParse({ customerName: "" });
    expect(result.success).toBe(false);
  });

  it("requires both given and family names", () => {
    const result = orderCreateSchema.safeParse({ customerName: "Ayşe" });
    expect(result.success).toBe(false);
  });

  it("rejects mixed characters", () => {
    const result = orderCreateSchema.safeParse({ customerName: "Ayşe 184" });
    expect(result.success).toBe(false);
  });

  it("rejects too long input", () => {
    const result = orderCreateSchema.safeParse({
      customerName: `Ayşe ${"a".repeat(100)}`,
    });
    expect(result.success).toBe(false);
  });

  it("normalizes Turkish case, spaces, Unicode and apostrophes for lookup", () => {
    expect(customerNameKey("  İPEK   IŞIK ")).toBe(customerNameKey("ipek ışık"));
    expect(customerNameKey("I\u0307pek Şahin")).toBe(customerNameKey("İpek Şahin"));
    expect(customerNameKey("Jean O’Neill")).toBe(customerNameKey("Jean O'Neill"));
  });

  it.each(["184", "Ayşe <Yılmaz>", "Ayşe / Yılmaz", "Ayşe 👋 Yılmaz"])("rejects invalid name %s", customerName => {
    expect(orderCreateSchema.safeParse({ customerName }).success).toBe(false);
  });
});

describe("trackSchema", () => {
  it("accepts a full name", () => {
    const result = trackSchema.safeParse({ customerName: "Ayşe Yılmaz" });
    expect(result.success).toBe(true);
  });

  it("rejects a first name alone", () => {
    const result = trackSchema.safeParse({ customerName: "Ayşe" });
    expect(result.success).toBe(false);
  });

  it("rejects empty", () => {
    const result = trackSchema.safeParse({ customerName: "" });
    expect(result.success).toBe(false);
  });
});

describe("formatDisplayName", () => {
  it.each([
    ["Ayşe Yılmaz", "Ayşe Y."],
    ["  Ayşe   Yılmaz ", "Ayşe Y."],
    ["Mehmet Ali Şahin", "Mehmet Ş."],
    ["İpek Işık", "İpek I."],
    ["Gökçe Aydın", "Gökçe A."],
    ["Jean-Luc O’Neill", "Jean-Luc O."],
    ["184", "184"],
  ])("shortens %s to %s for the public display", (input, expected) => {
    expect(formatDisplayName(input)).toBe(expected);
  });
});

import { describe, it, expect } from "vitest";
import { resolveOrderItems } from "../../src/lib/coffee-menu";
import { orderCreateSchema } from "../../src/lib/validations";

describe("order contents", () => {
  it("resolves server prices and preserves number-only orders", () => {
    expect(orderCreateSchema.safeParse({ customerName: "Ayşe Yılmaz" }).success).toBe(true);
    const items = resolveOrderItems([{ productId: "latte", quantity: 1 }, { productId: "americano", quantity: 2 }, { productId: "cappuccino", quantity: 1 }]);
    expect(items.reduce((sum,item) => sum + item.unitPrice*item.quantity,0)).toBe(31300);
    expect(items[0].name).toBe("Latte");
  });
  it("rejects price injection and malformed quantities", () => {
    for (const item of [{ productId:"latte",quantity:1,unitPrice:1 }, { productId:"latte",quantity:-1 }, {productId:"latte",quantity:1.5}, {productId:"latte",quantity:100}]) {
      expect(orderCreateSchema.safeParse({customerName:"Ayşe Yılmaz",items:[item]}).success).toBe(false);
    }
  });
  it("rejects unknown and duplicate products", () => {
    expect(() => resolveOrderItems([{productId:"unknown",quantity:1}])).toThrow();
    expect(() => resolveOrderItems([{productId:"latte",quantity:99},{productId:"latte",quantity:99}])).toThrow();
  });
});

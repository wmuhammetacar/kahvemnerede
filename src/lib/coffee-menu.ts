// Initial menu and TRY prices supplied in the approved cashier reference.
// Store a server-resolved snapshot with each order so later menu edits cannot
// change an existing order's contents or price. Amounts are integer kuruş.
export const COFFEE_MENU = [
  { id: "americano", name: "Americano", price: 7200, category: "Kahveler" },
  { id: "latte", name: "Latte", price: 8600, category: "Kahveler" },
  { id: "cappuccino", name: "Cappuccino", price: 8300, category: "Kahveler" },
  { id: "mocha", name: "Mocha", price: 8800, category: "Özel Tarifler" },
  { id: "espresso", name: "Espresso", price: 6300, category: "Kahveler" },
  { id: "flat-white", name: "Flat White", price: 8000, category: "Kahveler" },
  { id: "iced-latte", name: "Iced Latte", price: 8500, category: "Soğuk İçecekler" },
  { id: "cold-brew", name: "Cold Brew", price: 7800, category: "Soğuk İçecekler" },
] as const;
export interface CartLine { productId: string; quantity: number }
export interface OrderLine extends CartLine { name: string; unitPrice: number }
export function priceLabel(amount: number) { return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 2 }).format(amount / 100); }
export function resolveOrderItems(lines: CartLine[]): OrderLine[] {
  const seen = new Set<string>();
  return lines.map(line => {
    const product = COFFEE_MENU.find(item => item.id === line.productId);
    if (!product || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 99 || seen.has(line.productId)) throw new Error("Geçersiz ürün veya adet");
    seen.add(line.productId);
    return { productId: product.id, name: product.name, unitPrice: product.price, quantity: line.quantity };
  });
}

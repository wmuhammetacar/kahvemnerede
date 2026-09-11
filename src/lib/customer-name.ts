export const CUSTOMER_NAME_MAX_LENGTH = 100;

export function cleanCustomerName(value: string): string {
  return value.normalize("NFC").trim().replace(/\s+/gu, " ").replace(/[’‘]/gu, "'");
}

export function customerNameKey(value: string): string {
  return cleanCustomerName(value).toLocaleLowerCase("tr-TR");
}

export function customerNameError(value: string): string | null {
  const name = cleanCustomerName(value);
  if (!name) return "Müşterinin adını ve soyadını girin.";
  if (name.length > CUSTOMER_NAME_MAX_LENGTH) return "Ad soyad en fazla 100 karakter olabilir.";
  // Support multiple given names, international letters, apostrophes and hyphens.
  if (!/^\p{L}[\p{L}\p{M}]*(?:['-][\p{L}\p{M}]+)*(?: \p{L}[\p{L}\p{M}]*(?:['-][\p{L}\p{M}]+)*)+$/u.test(name)) {
    return "Adınızı ve soyadınızı aralarında boşluk bırakarak girin.";
  }
  return null;
}

// Public pickup display: first given name plus the surname initial ("Ayşe Y.").
// Falls back to the stored label for historical single-token (numeric) orders.
export function formatDisplayName(value: string): string {
  const parts = cleanCustomerName(value).split(" ").filter(Boolean);
  if (parts.length < 2) return parts[0] ?? "";
  const initial = Array.from(parts[parts.length - 1])[0]?.toLocaleUpperCase("tr-TR") ?? "";
  return `${parts[0]} ${initial}.`;
}

"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { cleanCustomerName, customerNameError, CUSTOMER_NAME_MAX_LENGTH } from "@/lib/customer-name";
import { apiError } from "@/lib/frontend-api";

interface Match {
  id: string;
  customerName: string;
  trackingToken: string;
  status: "WAITING" | "READY";
  createdAt: string;
}

export function CustomerLookup({ slug, initialName = "", autoFocus = false }: { slug: string; initialName?: string; autoFocus?: boolean }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [matches, setMatches] = useState<Match[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingRef = useRef(false);
  const link = (token: string) => `/t/${encodeURIComponent(token)}?branch=${encodeURIComponent(slug)}`;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pendingRef.current) return;
    setError("");
    setMatches([]);
    const customerName = cleanCustomerName(name);
    const invalid = customerNameError(customerName);
    if (invalid) { setError(invalid); inputRef.current?.focus(); return; }
    pendingRef.current = true;
    setBusy(true);
    try {
      const response = await fetch(`/api/b/${encodeURIComponent(slug)}/track`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ customerName }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(apiError(result, "Sipariş bulunamadı."));
      const orders: Match[] = result.orders;
      if (!Array.isArray(orders) || !orders.length) throw new Error("Bu ad soyadla aktif sipariş bulunamadı.");
      if (orders.length === 1) router.push(link(orders[0].trackingToken));
      else setMatches(orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bağlantı hatası. Tekrar deneyin.");
      inputRef.current?.focus();
    } finally { setBusy(false); pendingRef.current = false; }
  }

  return <div className="customer-lookup">
    <form onSubmit={submit} noValidate aria-busy={busy}>
      <label htmlFor="track-input" className="field-label">Adınız soyadınız</label>
      <input ref={inputRef} id="track-input" type="text" className="field-input customer-name-input"
        value={name} onChange={event => { setName(event.target.value); setError(""); setMatches([]); }}
        maxLength={CUSTOMER_NAME_MAX_LENGTH} placeholder="Örn. Ayşe Yılmaz" autoComplete="name" autoCapitalize="words"
        autoFocus={autoFocus} spellCheck={false} readOnly={busy} aria-invalid={!!error}
        aria-describedby={error ? "track-hint track-error" : "track-hint"} />
      <p id="track-hint" className="page-description">Kasada verdiğiniz adı ve soyadı girin.</p>
      {error && <p id="track-error" className="notice notice-danger mt-4" role="alert">{error}</p>}
      <button type="submit" className="btn btn-primary" disabled={busy || !name.trim()}>{busy ? "Sipariş aranıyor..." : "Siparişimi bul"}</button>
    </form>
    {matches.length > 1 && <section className="customer-matches" aria-label="Eşleşen siparişler">
      <h2 role="status">Bu ad soyadla {matches.length} sipariş var</h2>
      <p>Sipariş verdiğiniz saate göre seçin.</p>
      <ul>{matches.map(order => <li key={order.id}><a href={link(order.trackingToken)}>
        <span><strong>{order.customerName}</strong><time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</time></span>
        <span className={order.status === "READY" ? "text-success" : "text-warning"}>{order.status === "READY" ? "Hazır" : "Hazırlanıyor"} ›</span>
      </a></li>)}</ul>
    </section>}
  </div>;
}

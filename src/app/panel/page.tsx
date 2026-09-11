"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/lib/hooks/use-toast";
import { useSSE } from "@/lib/hooks/use-sse";
import { vibrate } from "@/lib/vibrate";
import { Toast } from "@/components/toast";
import { ConnectionDot } from "@/components/connection-dot";
import { WAIT_THRESHOLDS, READY_UNDO_WINDOW_MS } from "@/lib/constants";
import { frontendRequest } from "@/lib/frontend-api";
import { StaffAccess } from "@/components/staff-access";
import { RitualLogo } from "@/components/ritual";
import { CoffeeClock, CoffeeFooter } from "@/components/coffee-details";
import { PanelNav } from "@/components/panel-nav";
import { cleanCustomerName, customerNameError, CUSTOMER_NAME_MAX_LENGTH } from "@/lib/customer-name";

interface Order {
  id: string;
  customerName: string;
  status: "WAITING" | "READY";
  createdAt: string;
  readyAt?: string;
}

export default function PanelPage() {
  return <StaffAccess><Panel /></StaffAccess>;
}

function Panel() {
  const router = useRouter();
  const { toast, show: showToast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [queueFilter, setQueueFilter] = useState("all");
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [elapsed, setElapsed] = useState<Record<string, string>>({});
  const [waitLevels, setWaitLevels] = useState<Record<string, "normal" | "warning" | "urgent">>({});
  const [loading, setLoading] = useState(true);
  const [undoOrderId, setUndoOrderId] = useState<string | null>(null);
  const [undoCountdown, setUndoCountdown] = useState(0);
  const [branchSlug, setBranchSlug] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [businessName, setBusinessName] = useState<string | null>(null);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const refreshRef = useRef<AbortController | null>(null);
  const revision = useRef(0);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const undoCountdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastSubmitRef = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const meRes = await fetch("/api/auth/me", { signal: controller.signal, credentials: "include" });
        if (meRes.ok) {
          const meData = await meRes.json();
          setBranchSlug(meData.user?.branchSlug || null);
          setUserRole(meData.user?.role || null);
          setBusinessName(meData.user?.business?.name || null);
          setMustChangePassword(meData.user?.mustChangePassword || false);
          if (meData.user?.mustChangePassword) router.replace("/change-password");
        }
      } catch {
        if (!controller.signal.aborted) setError("Siparişler yüklenemedi. Tekrar deneyin.");
      }
    }
    load();
    inputRef.current?.focus();
    return () => controller.abort();
  }, [router]);

  const refreshOrders = useCallback(async () => {
    refreshRef.current?.abort();
    const controller = new AbortController();
    refreshRef.current = controller;
    const version = revision.current;
    try {
      const data = await frontendRequest("/api/orders", { signal: controller.signal });
      if (!controller.signal.aborted && version === revision.current) {
        setOrders(data.orders || []);
        setLoadError("");
      }
    } catch {
      if (!controller.signal.aborted) setLoadError("Siparişler yenilenemedi.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshOrders();
    return () => refreshRef.current?.abort();
  }, [refreshOrders]);

  const { connected } = useSSE({
    url: "/api/events/orders",
    onConnected: refreshOrders,
    onMessage: useCallback((data: Record<string, unknown>) => {
      if (data.type === "connected") return;
      revision.current++;
      if (Array.isArray(data.orders)) { setOrders(data.orders as Order[]); setLoadError(""); setLoading(false); return; }
      const type = data.type as string;
      const order = data.order as Order | undefined;
      if (type === "ORDER_CREATED" && order) {
        setOrders((prev) => { if (prev.some((o) => o.id === order.id)) return prev; vibrate(15); return [order, ...prev]; });
      } else if (type === "ORDER_UPDATED" && order) {
        setOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)]);
      } else if (type === "ORDER_COMPLETED" && order) {
        vibrate([10, 50, 10]);
        setOrders((prev) => prev.filter((o) => o.id !== order.id));
      }
    }, []),
    pollUrl: "/api/orders",
    pollInterval: 5000,
  });

  const hasWaiting = orders.some((o) => o.status === "WAITING");
  useEffect(() => {
    if (!hasWaiting) return;
    const interval = setInterval(() => {
      const now = Date.now();
      const times: Record<string, string> = {};
      const levels: Record<string, "normal" | "warning" | "urgent"> = {};
      for (const order of orders) {
        if (order.status === "WAITING") {
          const diff = Math.floor((now - new Date(order.createdAt).getTime()) / 1000);
          const m = Math.floor(diff / 60);
          const s = diff % 60;
          times[order.id] = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
          const ms = now - new Date(order.createdAt).getTime();
          if (ms >= WAIT_THRESHOLDS.WARNING_MAX_MS) levels[order.id] = "urgent";
          else if (ms >= WAIT_THRESHOLDS.NORMAL_MAX_MS) levels[order.id] = "warning";
          else levels[order.id] = "normal";
        }
      }
      setElapsed(times);
      setWaitLevels(levels);
    }, 1000);
    return () => clearInterval(interval);
  }, [orders, hasWaiting]);

  useEffect(() => {
    if (!undoOrderId) return;
    setUndoCountdown(Math.ceil(READY_UNDO_WINDOW_MS / 1000));
    undoCountdownRef.current = setInterval(() => {
      setUndoCountdown((prev) => { if (prev <= 1) { if (undoCountdownRef.current) clearInterval(undoCountdownRef.current); return 0; } return prev - 1; });
    }, 1000);
    undoTimerRef.current = setTimeout(() => { setUndoOrderId(null); setUndoCountdown(0); if (undoCountdownRef.current) clearInterval(undoCountdownRef.current); }, READY_UNDO_WINDOW_MS);
    return () => { if (undoTimerRef.current) clearTimeout(undoTimerRef.current); if (undoCountdownRef.current) clearInterval(undoCountdownRef.current); };
  }, [undoOrderId]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (submitting) return;
      const now = Date.now();
      if (now - lastSubmitRef.current < 500) return;
      lastSubmitRef.current = now;
      setError("");
      const trimmed = cleanCustomerName(customerName);
      const nameError = customerNameError(trimmed);
      if (nameError) {
        vibrate(20);
        setError(nameError);
        inputRef.current?.focus();
        return;
      }
      setSubmitting(true);
      try {
        const data = await frontendRequest("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ customerName: trimmed }),
          credentials: "include",
        });
        revision.current++;
        vibrate([10, 30, 10]);
        setCustomerName("");
        showToast(`${trimmed} için sipariş eklendi`);
        if (data.order) {
          setOrders((prev) => {
            if (prev.some((o) => o.id === data.order.id)) return prev;
            return [{ id: data.order.id, customerName: data.order.customerName, status: data.order.status, createdAt: data.order.createdAt }, ...prev];
          });
        }
        inputRef.current?.focus();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Bağlantı hatası");
        inputRef.current?.focus();
      } finally {
        setSubmitting(false);
      }
    },
    [customerName, submitting, showToast]
  );

  async function mutateOrder(id: string, action: "ready" | "undo-ready" | "complete") {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setError("");
    revision.current++;
    try {
      const data = await frontendRequest(`/api/orders/${id}/${action}`, { method: "PATCH" });
      revision.current++;
      if (data.order) setOrders(prev => data.order.status === "COMPLETED" ? prev.filter(o => o.id !== id) : [data.order, ...prev.filter(o => o.id !== id)]);
      if (action === "ready") setUndoOrderId(id);
      else if (undoOrderId === id) setUndoOrderId(null);
      vibrate(10);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sipariş güncellenemedi.");
    } finally {
      pendingRef.current = false;
      setPending(false);
      void refreshOrders();
    }
  }
  const handleReady = (id: string) => mutateOrder(id, "ready");
  const handleUndoReady = (id: string) => mutateOrder(id, "undo-ready");
  const handleComplete = (id: string) => mutateOrder(id, "complete");

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    router.push("/login");
  }

  const waitingOrders = orders.filter((o) => o.status === "WAITING").sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  const readyOrders = orders.filter((o) => o.status === "READY").sort((a, b) => new Date(b.readyAt || b.createdAt).getTime() - new Date(a.readyAt || a.createdAt).getTime());

  return (
    <div className="cashier-root">
      <header className="cashier-header">
          <RitualLogo compact />
          <div className="cashier-identity">
            <h1>{businessName || "Servis"}</h1>
            <span className="cashier-connection"><ConnectionDot connected={connected} />{connected ? "Bağlı" : "Bağlantı kuruluyor..."}</span>
          </div>
          <PanelNav admin={userRole === "ADMIN"} linksOnly />
          <CoffeeFooter />
          <div className="cashier-header-actions">
            {branchSlug && (
              <a href={`/b/${branchSlug}/display`} target="_blank" rel="noopener noreferrer" className="cashier-display-link">
                Müşteri ekranı ↗
              </a>
            )}
            <button onClick={handleLogout} className="btn btn-ghost btn-sm">Çıkış</button>
          </div>
      </header>

      <main className="service-workspace">
        <div className="cashier-workspace-heading">
          <div>
            <h2>Servis</h2>
            <p className="coffee-subtitle">Adı soyadı ekle, hazır olduğunda haber ver.</p>
          </div>
          <CoffeeClock />
          <p className="cashier-active-count">{loading ? "Siparişler yükleniyor" : <><strong>{orders.length}</strong> aktif sipariş</>}</p>
        </div>
        <section className="service-entry" aria-label="Yeni sipariş">
          <div className="cashier-entry-heading">
            <span className="cashier-entry-symbol" aria-hidden="true">+</span>
            <h2>Yeni sipariş</h2>
            <p>Müşterinin adıyla başlar.</p>
          </div>
          {mustChangePassword && (
            <p role="alert" style={{ marginBottom: 16, fontSize: 13 }}>
              <a href="/change-password" style={{ color: "var(--status-danger)" }}>Devam etmek için şifrenizi değiştirin.</a>
            </p>
          )}

          <form id="cashier-order-form" onSubmit={handleSubmit} aria-label="Sipariş ekleme formu" aria-busy={submitting} className="cashier-command">
             <label htmlFor="order-input" className="field-label">Müşterinin adı soyadı</label>
              <input
                ref={inputRef}
                id="order-input"
                type="text"
                maxLength={CUSTOMER_NAME_MAX_LENGTH}
                placeholder="Örn. Ayşe Yılmaz"
                value={customerName}
                onChange={(e) => { setCustomerName(e.target.value); setError(""); }}
                className="cashier-order-input cashier-name-input"
                autoCapitalize="words"
                spellCheck={false}
                autoFocus
                autoComplete="off"
                readOnly={submitting}
                aria-describedby={error ? "order-hint order-error" : "order-hint"}
                aria-invalid={!!error}
              />
            <button type="submit" disabled={submitting || !customerName.trim()} className="btn btn-primary">
              {submitting ? "Ekleniyor..." : "Sipariş Oluştur"}
            </button>
            <p id="order-hint" className="cashier-command-hint"><kbd>Enter ↵</kbd> ile kaydet</p>
            {error && (
              <p id="order-error" className="cashier-command-error" role="alert">
                {error}
              </p>
            )}
          </form>
          <div className="cashier-entry-note">
            <span aria-hidden="true">01 / 02</span>
            <p>Adı soyadı ekleyin.<br />Hazırlanınca <strong>Hazır</strong> olarak işaretleyin.</p>
          </div>
        </section>

        <section id="active-orders" className="queue-area" data-filter={queueFilter}>
          <div className="coffee-active-heading"><div><h2>Aktif Siparişler</h2><p>Hazırlanan ve bekleyen siparişler</p></div><div className="coffee-queue-filters">{[["all","Tümü",orders.length],["waiting","Hazırlanıyor",waitingOrders.length],["ready","Hazır",readyOrders.length]].map(([value,label,count]) => <button key={value} aria-pressed={queueFilter === value} onClick={() => setQueueFilter(String(value))}>{label} <span>{count}</span></button>)}</div></div>
          {pending && <p role="status" style={{ fontSize: 13, color: "var(--text-tertiary)", marginBottom: 12 }}>Sipariş güncelleniyor...</p>}
          {loadError && <div role="alert" style={{ color: "var(--status-danger)", marginBottom: 16, fontSize: 13 }}>{loadError} <button onClick={refreshOrders} style={{ textDecoration: "underline" }}>Yenile</button></div>}
          <fieldset disabled={pending} aria-label="Aktif siparişler" style={{ border: "none", padding: 0 }}>
            {loading ? (
              <div role="status" aria-label="Siparişler yükleniyor" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {[1, 2, 3].map((i) => (<div key={i} style={{ height: 64, background: "var(--surface-soft)", borderRadius: "var(--radius-md)", animation: "pulse-dot 2s ease-in-out infinite" }} />))}
              </div>
            ) : orders.length === 0 ? (
              <div className="service-empty">
                <h2>Henüz sipariş yok</h2>
                <p style={{ color: "var(--text-tertiary)", marginTop: 8 }}>Müşterinin adını ve soyadını girip Enter ile ekleyin.</p>
              </div>
            ) : (
              <div className="cashier-queues">
                  <div className="queue-section queue-section--ready" data-empty={!readyOrders.length}>
                    <div className="queue-section-header">
                      <div>
                      <h2 id="ready-heading" className="queue-section-title" style={{ color: "var(--status-ready)" }}>Hazır</h2>
                      <p className="queue-section-caption">Teslim noktasında</p>
                      </div>
                      <span className="queue-section-count">{readyOrders.length}</span>
                    </div>
                    <div className="cashier-queue-scroll" role="region" aria-labelledby="ready-heading" tabIndex={0}>
                      {readyOrders.length === 0 && <div className="cashier-queue-empty"><span aria-hidden="true">✓</span><p>Hazır sipariş yok.</p><small>Hazırlanan siparişler burada yerini alır.</small></div>}
                      {readyOrders.map((order) => {
                        const isUndoTarget = undoOrderId === order.id;
                        return (
                          <div key={order.id} className="queue-row queue-row--ready">
                             <div className="order-customer"><strong>{order.customerName}</strong><time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}</time></div>
                            <div className="order-actions">
                              {isUndoTarget && undoCountdown > 0 && (
                                <button onClick={() => handleUndoReady(order.id)} className="btn btn-ghost btn-sm cashier-undo" aria-label={`${order.customerName} siparişini geri al`}>
                                  Geri al <span className="order-timer">{undoCountdown} sn</span>
                                </button>
                              )}
                              <button onClick={() => handleComplete(order.id)} className="btn btn-ghost btn-sm" aria-label={`${order.customerName} siparişi teslim edildi`}>
                                  Teslim edildi
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="queue-section queue-section--waiting" data-empty={!waitingOrders.length}>
                    <div className="queue-section-header">
                      <div>
                      <h2 id="waiting-heading" className="queue-section-title">Bekleyen</h2>
                      <p className="queue-section-caption">En uzun bekleyen önce</p>
                      </div>
                      <span className="queue-section-count">{waitingOrders.length}</span>
                    </div>
                    <div className="cashier-queue-scroll" role="region" aria-labelledby="waiting-heading" tabIndex={0}>
                      {waitingOrders.length === 0 && <div className="cashier-queue-empty"><p>Bekleyen sipariş yok.</p><small>Yeni siparişler burada sıraya girer.</small></div>}
                      {waitingOrders.map((order) => {
                        const level = waitLevels[order.id] || "normal";
                        return (
                          <div
                            key={order.id}
                            className={`queue-row ${
                              level === "urgent" ? "queue-row--urgent" : level === "warning" ? "queue-row--warning" : "queue-row--waiting"
                            }`}
                          >
                             <div className="order-customer"><strong>{order.customerName}</strong><time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}</time></div>
                            <div className="order-meta">
                              <span
                                className="order-wait-label"
                                style={{ color: level === "urgent" ? "var(--status-danger)" : level === "warning" ? "var(--status-waiting)" : "var(--text-tertiary)" }}
                              >
                                {level === "urgent" ? "Gecikti" : level === "warning" ? "Uzun bekleme" : "Sırada"}
                              </span>
                              <span className="order-timer" style={{ color: level === "urgent" ? "var(--status-danger)" : undefined }}>
                                {elapsed[order.id] || "00:00"}
                              </span>
                            </div>
                            <div className="order-actions">
                              <button onClick={() => handleReady(order.id)} className="btn btn-ready btn-sm" aria-label={`${order.customerName} siparişi hazır`}>
                                Hazır
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
              </div>
            )}
          </fieldset>
        </section>
      </main>

      {toast && <Toast message={toast.message} exiting={toast.exiting} />}
    </div>
  );
}

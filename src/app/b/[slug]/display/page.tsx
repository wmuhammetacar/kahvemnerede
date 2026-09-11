"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { useSSE } from "@/lib/hooks/use-sse";
import { PublicBranding } from "@/components/public-branding";
import { ConnectionDot } from "@/components/connection-dot";
import { CoffeeClock, CoffeeFooter, CoffeeIcon } from "@/components/coffee-details";
import { formatDisplayName } from "@/lib/customer-name";

interface ReadyOrder {
  id: string;
  customerName: string;
  createdAt: string;
}


export default function BranchDisplayPage() {
  const params = useParams();
  const slug = params.slug as string;
  return <BranchDisplay key={slug} slug={slug} />;
}

function BranchDisplay({ slug }: { slug: string }) {
  const [orders, setOrders] = useState<ReadyOrder[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [waiting, setWaiting] = useState<ReadyOrder[]>([]);
  const [waitingError, setWaitingError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const response = await fetch(`/api/b/${encodeURIComponent(slug)}/orders?status=WAITING`, { signal: controller.signal });
        if (!response.ok) throw new Error("Queue unavailable");
        const data = await response.json();
        if (!controller.signal.aborted) { setWaiting(data.orders || []); setWaitingError(false); }
      } catch { if (!controller.signal.aborted) setWaitingError(true); }
    };
    void refresh();
    const timer = setInterval(refresh, 5000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [slug]);



  const { connected } = useSSE({
    url: `/api/b/${encodeURIComponent(slug)}/display`,
    pollUrl: `/api/b/${encodeURIComponent(slug)}/orders?status=READY`,
    onMessage: (data) => {
      if (Array.isArray(data.orders)) {
        setOrders(
          data.orders
            .filter(
              (o): o is ReadyOrder =>
                !!o &&
                typeof o === "object" &&
                typeof o.id === "string" &&
                typeof o.customerName === "string" &&
                typeof o.createdAt === "string" &&
                (!o.status || o.status === "READY")
            )
            .map((o) => ({ id: o.id, customerName: o.customerName, createdAt: o.createdAt }))
        );
        setLoaded(true);
      } else if (data.type === "READY_ADDED" && typeof data.id === "string" && typeof data.customerName === "string" && typeof data.createdAt === "string") {
        const order = { id: data.id, customerName: data.customerName, createdAt: data.createdAt };
        setOrders((prev) =>
          prev.some((o) => o.id === order.id)
            ? prev
            : [...prev, order]
        );
      } else if (data.type === "READY_REMOVED") {
        setOrders((prev) => prev.filter((o) => o.id !== data.id));
      }
    },
  });

  return (
    <main className="display-stage select-none">
      <header className="display-header">
        <PublicBranding slug={slug} />
        <CoffeeClock />
      </header>

      <div className="display-content">
        <div className="coffee-display-title"><h1>HAZIR SİPARİŞLER</h1><p>ADINIZI KONTROL EDİN</p></div>
        <div className="coffee-display-columns">
        <section className="coffee-display-column coffee-display-column--ready" aria-label="Hazır siparişler">
        <CoffeeIcon /><h2>HAZIR</h2><p>Siparişinizi teslim alabilirsiniz.</p>
        {!loaded ? (
          <div className="display-empty">
            <p style={{ fontSize: 18, color: "var(--luuq-bone)", opacity: 0.6 }}>
              Yükleniyor...
            </p>
          </div>
        ) : orders.length === 0 ? (
          <div className="display-empty">
            <h1>
              Yeni siparişler
              <br />
              hazırlanıyor.
            </h1>
            <p>
              Siparişiniz hazır olduğunda adınız burada görünecek.
            </p>
          </div>
        ) : (
          <div className="display-grid" data-count={orders.length}>
            {orders.map((order) => (
              <div key={order.id} className="display-tile">
                <div className="display-tile-name">{formatDisplayName(order.customerName)}</div>
                <time className="display-order-time" dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })} siparişi</time>
                <div className="display-tile-label">Hazır</div>
              </div>
            ))}
          </div>
        )}
        </section>
        <section className="coffee-display-column" aria-label="Hazırlanan siparişler"><CoffeeIcon kind="clock"/><h2>HAZIRLANIYOR</h2><p>Biraz daha bekleyin.</p>{waitingError ? <p role="status">Siparişler yenilenemedi.</p> : waiting.length === 0 ? <p>Bekleyen sipariş yok.</p> : waiting.map(order => <div className="coffee-waiting-name" key={order.id}><strong>{formatDisplayName(order.customerName)}</strong><time className="display-order-time" dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })} siparişi</time></div>)}</section>
        </div>
        <div className="coffee-display-art" aria-hidden="true" />
        <CoffeeFooter />
      </div>

      <footer className="display-footer">
        <p>Siparişinizi teslim noktasından alabilirsiniz.</p>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <ConnectionDot connected={connected} />
          {!connected && <span>Bağlantı bekleniyor...</span>}
        </div>
      </footer>
    </main>
  );
}

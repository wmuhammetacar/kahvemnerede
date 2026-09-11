"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { vibrate } from "@/lib/vibrate";
import { useSSE } from "@/lib/hooks/use-sse";
import { PublicBranding } from "@/components/public-branding";
import { CoffeeStatus } from "@/components/coffee-status";

interface TrackData {
  customerName: string;
  status: "WAITING" | "READY" | "COMPLETED";
  branchSlug?: string;
  createdAt?: string;
  readyAt?: string | null;
}

function playReadySound() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1100, ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.5);
    osc.onended = () => { void ctx.close(); };
  } catch { /* AudioContext not available */ }
}

function triggerVibration() { vibrate([50, 30, 50]); }

function sendNotification(customerName: string) {
  if ("Notification" in window && Notification.permission === "granted") {
    try { new Notification("Siparişiniz hazır", { body: `${customerName}, siparişinizi teslim noktasından alabilirsiniz.`, icon: "/favicon.ico" }); } catch { /* Some mobile browsers require service-worker notifications. */ }
  }
}

export default function TrackingPage() {
  const params = useParams();
  const router = useRouter();
  const token = params.token as string;
  const [data, setData] = useState<TrackData | null>(null);
  const [error, setError] = useState("");
  const [notifyEnabled, setNotifyEnabled] = useState(false);
  const [notificationMessage, setNotificationMessage] = useState("");
  const [branchHint, setBranchHint] = useState<string | undefined>();
  const requestRef = useRef<AbortController | null>(null);
  const prevStatusRef = useRef<string | null>(null);
  const hasInteractedRef = useRef(false);
  const audioActivatedRef = useRef(false);
  const branchSlug = data?.branchSlug || branchHint;
  const newOrderUrl = branchSlug ? `/b/${encodeURIComponent(branchSlug)}/track` : null;

  useEffect(() => {
    const hint = new URLSearchParams(window.location.search).get("branch");
    setBranchHint(hint || undefined);
    const syncPermission = () => setNotifyEnabled("Notification" in window && Notification.permission === "granted");
    syncPermission();
    window.addEventListener("focus", syncPermission);
    return () => window.removeEventListener("focus", syncPermission);
  }, []);

  const activateAudio = useCallback(() => {
    if (audioActivatedRef.current) return;
    audioActivatedRef.current = true;
    try { const ctx = new AudioContext(); if (ctx.state === "suspended") ctx.resume(); ctx.close(); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    function handleInteraction() { hasInteractedRef.current = true; activateAudio(); }
    document.addEventListener("touchstart", handleInteraction, { once: true });
    document.addEventListener("click", handleInteraction, { once: true });
    return () => { document.removeEventListener("touchstart", handleInteraction); document.removeEventListener("click", handleInteraction); };
  }, [activateAudio]);

  const fetchStatus = useCallback(async () => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    try {
      const res = await fetch(`/api/track/${token}`, { signal: controller.signal });
      if (!res.ok) { setError(res.status === 404 ? "Sipariş bulunamadı" : "Sipariş güncellenemedi. Tekrar deneyin."); return; }
      const result = await res.json();
      if (controller.signal.aborted) return;
      setData(result);
      setError("");
    } catch { if (!controller.signal.aborted) setError("Bağlantı hatası"); }
  }, [token]);

  useEffect(() => {
    setData(null); setError(""); prevStatusRef.current = null; void fetchStatus();
    return () => requestRef.current?.abort();
  }, [fetchStatus]);

  const { connected } = useSSE({
    url: `/api/events/track/${token}`,
    pollUrl: `/api/track/${token}`,
    onConnected: fetchStatus,
    onMessage: (snapshot) => {
      if (typeof snapshot.customerName !== "string" || !["WAITING", "READY", "COMPLETED"].includes(String(snapshot.status))) return;
      requestRef.current?.abort();
      setData(prev => ({ ...prev, ...snapshot }) as TrackData);
      setError("");
    },
  });

  useEffect(() => {
    if (!data) return;
    const prevStatus = prevStatusRef.current;
    const currentStatus = data.status;
    if (prevStatus !== null && prevStatus !== currentStatus) {
      if (currentStatus === "READY") {
        if (hasInteractedRef.current) playReadySound();
        triggerVibration();
        if (notifyEnabled) sendNotification(data.customerName);
      }
    }
    prevStatusRef.current = currentStatus;
  }, [data, notifyEnabled]);

  const connectionNotice = !connected && (
    <p className="customer-connection-notice" role="status">
      Canlı bağlantı bekleniyor. Son alınan durum gösteriliyor; güncellemeler gecikebilir.
    </p>
  );

  if (error) {
    return (
      <main className="customer-stage">
        <div className="customer-content">
          <PublicBranding key={branchSlug} slug={branchSlug} />
          <p style={{ color: "var(--text-secondary)", fontSize: 16, marginTop: 20 }}>{error}</p>
          <button onClick={fetchStatus} className="btn btn-ghost" style={{ marginTop: 16 }}>Yeniden Dene</button>
          {newOrderUrl && <a href={newOrderUrl} style={{ color: "var(--text-tertiary)", fontSize: 14, marginTop: 12 }}>Şubede başka sipariş takip et</a>}
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="customer-stage" role="status" aria-busy="true"><div className="customer-content"><PublicBranding /><p className="text-muted">Siparişiniz yükleniyor...</p><div className="skeleton h-24 mt-6" aria-hidden="true" /></div></main>
    );
  }

  if (data.status === "COMPLETED") {
    return (
      <main className="customer-stage customer-waiting">
        <div className="customer-content">
          <PublicBranding key={branchSlug} slug={branchSlug} />
          <div style={{ fontSize: 56, marginTop: 24, marginBottom: 12, color: "var(--status-complete)" }}>✓</div>
          <h1 className="customer-heading">Afiyet olsun.</h1>
          <p className="coffee-status-name">{data.customerName}</p>
          <p style={{ color: "var(--text-secondary)", fontSize: 15, marginTop: 8 }}>Siparişiniz teslim edildi.</p>
          {connectionNotice}
          {newOrderUrl ? (
            <button onClick={() => router.push(newOrderUrl)} className="btn btn-ghost" style={{ marginTop: 20 }}>Yeni Sipariş Takip Et</button>
          ) : <p style={{ color: "var(--text-tertiary)", fontSize: 14, marginTop: 16 }}>Yeni sipariş için şubenizin QR kodunu okutun.</p>}
        </div>
      </main>
    );
  }

  if (data.status === "WAITING") {
    return (
      <CoffeeStatus key={token} customerName={data.customerName} status={data.status} branchSlug={branchSlug} createdAt={data.createdAt} readyAt={data.readyAt}>
          {connectionNotice}
          <div style={{ marginTop: 24 }}>
            {notifyEnabled ? (
              <p style={{ fontSize: 12, color: "var(--status-complete)", fontWeight: 600 }}>Bildirim açık</p>
            ) : (
              <button
                onClick={async () => {
                  activateAudio();
                  if (!("Notification" in window)) { setNotificationMessage("Bu tarayıcı bildirimleri desteklemiyor. Takip ekranını açık tutun."); return; }
                  try {
                    const permission = await Notification.requestPermission();
                    setNotifyEnabled(permission === "granted");
                    setNotificationMessage(permission === "granted" ? "" : "Bildirim izni verilmedi. Takip ekranını açık tutun.");
                  } catch { setNotificationMessage("Bildirim açılamadı. Takip ekranını açık tutun."); }
                }}
                className="btn btn-ghost"
              >
                Hazır olduğunda bana bildir
              </button>
            )}
            {notificationMessage && <p role="status" style={{ fontSize: 12, color: "var(--text-tertiary)", marginTop: 12, maxWidth: 280 }}>{notificationMessage}</p>}
          </div>
      </CoffeeStatus>
    );
  }

  return (
    <CoffeeStatus key={token} customerName={data.customerName} status={data.status} branchSlug={branchSlug} createdAt={data.createdAt} readyAt={data.readyAt}>
        {connectionNotice}
    </CoffeeStatus>
  );
}

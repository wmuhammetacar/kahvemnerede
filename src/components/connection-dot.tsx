"use client";

export function ConnectionDot({ connected }: { connected: boolean }) {
  return (
    <span
      role="img"
      className={`inline-block w-2 h-2 rounded-full ${connected ? "animate-pulse-dot" : ""}`}
      style={{ background: connected ? "var(--status-complete)" : "var(--text-tertiary)" }}
      title={connected ? "Bağlı" : "Bağlantı kuruluyor..."}
      aria-label={connected ? "Bağlı" : "Bağlantı kuruluyor..."}
    />
  );
}

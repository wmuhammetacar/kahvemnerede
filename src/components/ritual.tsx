import type { ReactNode } from "react";

export function RitualLogo({ compact = false }: { compact?: boolean }) {
  return <div className={`ritual-logo${compact ? " ritual-logo--compact" : ""}`}>
    {/* Official, locally hosted asset. Preserve original proportions and colors. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/luuq-logo.png" alt="LUUQ Coffee Roastery" width={370} height={189} />
  </div>;
}

export function Gateway({ children }: { children: ReactNode }) {
  return <main className="gateway"><aside className="gateway-brand"><RitualLogo /><div><p className="eyebrow">SERVICE RITUAL</p><p className="gateway-brand-title">Her fincanın<br />ardında bir ekip.</p><p>Özenle hazırla. Birlikte sun.</p></div><span className="eyebrow">LUUQ COFFEE ROASTERY</span></aside><section className="gateway-form">{children}</section></main>;
}

"use client";
import { useEffect, useState } from "react";
import { RitualLogo } from "./ritual";

export function PublicBranding({ slug, ready = false }: { slug?: string; ready?: boolean }) {
  const [branding, setBranding] = useState<{ branch: { name: string }; business: { name: string; logoUrl: string | null; primaryColor: string | null; trackingTitle: string | null; readyMessage: string | null } } | null>(null);
  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    fetch(`/api/public/branding/${encodeURIComponent(slug)}`, { signal: controller.signal }).then(async res => {
      if (res.ok) setBranding(await res.json());
    }).catch(() => {});
    return () => controller.abort();
  }, [slug]);
  const business = branding?.business;
  return <div className="public-branding text-center mb-6 space-y-2">
    {business?.logoUrl && (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={business.logoUrl} alt={business.name} width={80} height={80} className="mx-auto max-h-20 object-contain" />
    )}
    {!business?.logoUrl && <RitualLogo />}
    {business?.name && <p className="tenant-name" data-brand-color={business.primaryColor || "STONE"}>{business.name}</p>}
    {branding && <p className="text-sm text-muted">{branding.branch.name}</p>}
    {(ready ? business?.readyMessage : business?.trackingTitle) && <p className="text-sm text-muted max-w-sm mx-auto break-words">{ready ? business?.readyMessage : business?.trackingTitle}</p>}
  </div>;
}

"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { RitualLogo } from "./ritual";

export function BranchLinkNeeded({ destination }: { destination: "track" | "display" }) {
  const router = useRouter();
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/me", { signal: controller.signal }).then(async res => {
      if (!res.ok) return;
      const { user } = await res.json();
      if (user?.mustChangePassword) router.replace("/change-password");
      else if (user?.branchSlug) router.replace(`/b/${encodeURIComponent(user.branchSlug)}/${destination}`);
    }).catch(() => {});
    return () => controller.abort();
  }, [destination, router]);
  return <main className="customer-stage"><div className="customer-content space-y-6">
    <RitualLogo />
    <h1 className="customer-heading">Şube bağlantısı gerekli</h1>
    <p className="text-muted">Siparişler doğru şubeden takip edilir. Lütfen bulunduğunuz şubenin QR kodunu okutun veya personelden şube bağlantısını isteyin.</p>
    <a href="/login" className="btn btn-ghost">Personel girişi</a>
  </div></main>;
}

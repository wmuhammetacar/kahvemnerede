"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RitualLogo } from "./ritual";

export function BranchLinkNeeded({ destination }: { destination: "track" | "display" }) {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/me", { signal: controller.signal }).then(async res => {
      if (!res.ok) { setChecking(false); return; }
      const { user } = await res.json();
      if (user?.mustChangePassword) router.replace("/change-password");
      else if (user?.branchSlug) router.replace(`/b/${encodeURIComponent(user.branchSlug)}/${destination}`);
      else setChecking(false);
    }).catch(() => { if (!controller.signal.aborted) setChecking(false); });
    return () => controller.abort();
  }, [destination, router]);
  if (checking) {
    return <main className="customer-stage" role="status" aria-busy="true"><div className="customer-content">
      <RitualLogo />
      <p className="text-muted mt-6">Şube bağlantınız kontrol ediliyor...</p>
    </div></main>;
  }
  return <main className="customer-stage"><div className="customer-content space-y-6">
    <RitualLogo />
    <h1 className="customer-heading">Şube bağlantısı gerekli</h1>
    <p className="text-muted">Siparişler doğru şubeden takip edilir. Lütfen bulunduğunuz şubenin QR kodunu okutun veya personelden şube bağlantısını isteyin.</p>
    <Link href="/login" className="btn btn-ghost">Personel girişi</Link>
  </div></main>;
}

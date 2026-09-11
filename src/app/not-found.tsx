"use client";

import { useRouter } from "next/navigation";
import { RitualLogo } from "@/components/ritual";

export default function NotFound() {
  const router = useRouter();

  return (
    <main className="customer-stage">
      <div className="customer-content space-y-6">
        <RitualLogo />
        <p className="eyebrow text-muted">404 / Sayfa bulunamadı</p>
        <div>
          <h1 className="customer-heading">Bu sayfa burada değil.</h1>
          <p className="text-muted text-sm mt-1">
            Aradığınız sayfa mevcut değil veya taşınmış olabilir.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 justify-center">
          <button
            onClick={() => router.back()}
            className="btn btn-ghost"
          >
            Geri Dön
          </button>
          <button
            onClick={() => router.push("/track")}
            className="btn btn-primary"
          >
            Sipariş Takip
          </button>
        </div>
      </div>
    </main>
  );
}

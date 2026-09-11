"use client";

import "./globals.css";
import "./coffee-reference.css";
import { RitualLogo } from "@/components/ritual";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="tr">
      <body>
        <main className="customer-stage">
          <div className="customer-content space-y-6">
            <RitualLogo />
            <div>
              <h1 className="customer-heading">
                Bir hata oluştu
              </h1>
              <p className="text-muted text-sm mt-1">
                Beklenmeyen bir sorun oluştu. Lütfen tekrar deneyin.
              </p>
            </div>
            <button
              onClick={reset}
              className="btn btn-primary"
            >
              Tekrar Dene
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}

import type { ReactNode } from "react";

export function LoadingState({ label = "Yükleniyor...", rows = 3 }: { label?: string; rows?: number }) {
  return <div className="async-state async-state--loading" role="status" aria-label={label}>
    {Array.from({ length: rows }, (_, index) => (
      <div key={index} className="skeleton async-state-row" aria-hidden="true" />
    ))}
  </div>;
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="async-state async-state--empty">
    <h2>{title}</h2>
    {description && <p>{description}</p>}
    {action}
  </div>;
}

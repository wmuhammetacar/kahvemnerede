"use client";
import { CoffeeBenefits, CoffeeFooter, CoffeeIcon } from "./coffee-details";
import { PublicBranding } from "./public-branding";
import { CustomerLookup } from "./customer-lookup";

export function CoffeeStatus({ customerName, status, branchSlug, createdAt, readyAt, children }: { customerName: string; status: "READY" | "WAITING" | "COMPLETED"; branchSlug?: string; createdAt?: string; readyAt?: string | null; children?: React.ReactNode }) {
  const ready = status === "READY";
  const title = ready ? "Hazır" : status === "COMPLETED" ? "Teslim edildi" : "Hazırlanıyor";
  return <main className="customer-stage"><div className="customer-content">
    <PublicBranding slug={branchSlug} ready={ready}/><p className="eyebrow">TAKİP</p><h2 className="customer-heading">Siparişin<br/>nerede?</h2><p className="coffee-subtitle">Kahveniz yolda, biz buradayız.</p>
    {branchSlug && <CustomerLookup slug={branchSlug} initialName={customerName} />}
    <CoffeeBenefits />
    <section className="coffee-status" aria-label={`${customerName} siparişinin durumu`}>
      <div className="coffee-status-header">
        <div><strong>Siparişiniz</strong><span className="coffee-status-name">{customerName}</span>{createdAt && <p className="coffee-order-date">{new Date(createdAt).toLocaleString("tr-TR", {day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"})}</p>}</div>
        <span className="coffee-status-badge">{title}</span>
      </div>
      <div className="coffee-status-main"><CoffeeIcon kind={ready ? "cup" : "clock"}/><div><h1>{title}</h1><p>{ready ? "Siparişinizi teslim noktasından alabilirsiniz." : status === "COMPLETED" ? "Afiyet olsun. Yine bekleriz." : "Kahveniz özenle hazırlanıyor."}</p></div></div>
      <div className="coffee-steps">{["Alındı","Hazırlanıyor","Hazır"].map((step,index) => { const timestamp = index === 0 ? createdAt : index === 2 ? readyAt : null; return <div key={step} data-active={index < 2 || status !== "WAITING"}><b>{index < 2 || status !== "WAITING" ? "✓" : "·"}</b><span>{step}</span>{timestamp && <time>{new Date(timestamp).toLocaleTimeString("tr-TR",{hour:"2-digit",minute:"2-digit"})}</time>}</div>; })}</div>{children}
    </section>
    <CoffeeFooter />
  </div></main>;
}

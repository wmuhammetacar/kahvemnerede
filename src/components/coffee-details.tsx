"use client";
import { useEffect, useState } from "react";

export function CoffeeIcon({ kind = "cup" }: { kind?: "cup" | "clock" | "star" }) {
  return <svg width="40" height="40" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{kind === "cup" ? <><path d="M5 12h19v8a8 8 0 0 1-8 8h-3a8 8 0 0 1-8-8zM24 14h2a4 4 0 0 1 0 8h-3M5 31h19M12 3c-4 4 4 4 0 8M18 1c-4 4 4 4 0 8" /></> : kind === "clock" ? <><circle cx="16" cy="16" r="13"/><path d="M16 7v10l7 4"/></> : <path d="m16 2 4 9 10 1-8 7 2 10-8-5-8 5 2-10-8-7 10-1z"/>}</svg>;
}
export function CoffeeBenefits() {
  return <div className="coffee-benefits">{([ ["cup", "Kolay Takip", "Adını ve soyadını gir"], ["clock", "Anlık Durum", "Siparişini anında gör"], ["star", "Daha İyi Deneyim", "Lezzete daha yakın ol"] ] as const).map(([kind, title, copy]) => <div key={kind}><CoffeeIcon kind={kind}/><strong>{title}</strong><span>{copy}</span></div>)}</div>;
}
export function CoffeeFooter() {
  return <footer className="coffee-footer"><span>LUUQ COFFEE ROASTERY</span><i/><p>İYİ KAHVELER DAHA İYİ GÜNLER</p></footer>;
}
export function CoffeeClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { const update = () => setNow(new Date()); update(); const timer = setInterval(update, 10000); return () => clearInterval(timer); }, []);
  return <div className="coffee-clock"><span>{now?.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}<br/>{now?.toLocaleDateString("tr-TR", { weekday: "long" })}</span><time>{now?.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}</time></div>;
}

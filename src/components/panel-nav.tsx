"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RitualLogo } from "./ritual";
import { CoffeeFooter } from "./coffee-details";

export function PanelNav({ admin = false, linksOnly = false }: { admin?: boolean; linksOnly?: boolean }) {
  const pathname = usePathname();
  const links = [
    ["/panel", "Servis"],
    ["/panel/history", "Geçmiş"],
    ...(admin ? [["/panel/reports", "Raporlar"], ["/panel/branches", "Şubeler"], ["/panel/staff", "Personel"]] : []),
    ["/panel/settings", "Ayarlar"],
  ];
  const navigation = (
      <nav aria-label="Servis menüsü">
        {links.map(([href, label]) => (
          <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </nav>
  );
  if (linksOnly) return navigation;
  return (
    <div className="panel-navigation no-print">
      <RitualLogo compact />
      <span className="eyebrow" style={{ color: "var(--luuq-accent)", fontSize: 10 }}>SERVICE RITUAL</span>
      {navigation}
      <CoffeeFooter />
    </div>
  );
}

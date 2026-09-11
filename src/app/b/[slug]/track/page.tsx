"use client";

import { useParams } from "next/navigation";
import { PublicBranding } from "@/components/public-branding";
import { CoffeeBenefits, CoffeeFooter } from "@/components/coffee-details";
import { CustomerLookup } from "@/components/customer-lookup";

export default function BranchTrackPage() {
  const { slug } = useParams<{ slug: string }>();
  return <main className="customer-stage">
    <div className="customer-content">
      <div className="mb-10">
        <PublicBranding key={slug} slug={slug} />
        <p className="eyebrow" style={{ color: "var(--luuq-accent)", marginBottom: 16 }}>TAKİP</p>
        <h1 className="customer-heading">Siparişin<br />nerede?</h1>
        <p className="coffee-subtitle">Kahveniz yolda, biz buradayız.</p>
      </div>
      <CustomerLookup key={slug} slug={slug} autoFocus />
      <CoffeeBenefits />
      <CoffeeFooter />
    </div>
  </main>;
}

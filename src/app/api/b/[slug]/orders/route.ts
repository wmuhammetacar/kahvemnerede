import { NextRequest, NextResponse } from "next/server";
import { serverError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { findBranchBySlug } from "@/lib/branch";
import { formatDisplayName } from "@/lib/customer-name";
import { consumePublicReadBudget, securityError } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    await consumePublicReadBudget(ip);

    const branch = await findBranchBySlug(slug);
    if (!branch) {
      return NextResponse.json({ error: "Şube bulunamadı" }, { status: 404 });
    }

    const status = request.nextUrl.searchParams.get("status") === "WAITING" ? "WAITING" : "READY";
    const orders = await prisma.order.findMany({
      where: { branchId: branch.id, status },
      select: { id: true, customerName: true, status: true, readyAt: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });

    // Public signage never exposes the full name; shorten server-side.
    return NextResponse.json({
      orders: orders.map(({ customerName, ...order }) => ({
        ...order,
        displayName: formatDisplayName(customerName),
      })),
    });
  } catch (e) {
    const securityResponse = securityError(e);
    if (securityResponse) return securityResponse;
    return serverError(e);
  }
}

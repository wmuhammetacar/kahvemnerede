import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    const order = await prisma.order.findUnique({
      where: { trackingToken: token, branch: { active: true, business: { active: true } } },
      select: {
        customerName: true,
        status: true,
        createdAt: true,
        readyAt: true,
        branch: { select: { slug: true } },
      },
    });

    if (!order) {
      return NextResponse.json(
        { error: "Sipariş bulunamadı" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      customerName: order.customerName,
      status: order.status,
      createdAt: order.createdAt,
      readyAt: order.readyAt,
      branchSlug: order.branch.slug,
    });
  } catch {
    return NextResponse.json({ error: "Sunucu hatası" }, { status: 500 });
  }
}

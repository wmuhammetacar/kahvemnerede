import { NextRequest, NextResponse } from "next/server";
import { serverError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { eventBus } from "@/lib/events";
import { formatDisplayName } from "@/lib/customer-name";
import { Prisma } from "@prisma/client";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(request);
    const { id } = await params;

    const order = await prisma.order.findFirst({
      where: {
        id,
        branchId: user.branchId,
      },
    });

    if (!order) {
      return NextResponse.json(
        { error: "Sipariş bulunamadı veya zaten hazır" },
        { status: 404 }
      );
    }

    const updated = await prisma.order.update({
      where: { id, branchId: user.branchId, status: "WAITING" },
      data: {
        status: "READY",
        readyAt: new Date(),
      },
    });

    // Notify staff SSE
    eventBus.publish(`orders:${user.branchId}`, JSON.stringify({
      type: "ORDER_UPDATED",
      order: {
        id: updated.id,
        customerName: updated.customerName,
        status: updated.status,
        createdAt: updated.createdAt.toISOString(),
        readyAt: updated.readyAt?.toISOString(),
      },
    }));

    // Notify customer tracking
    eventBus.publish(`track:${order.trackingToken}`, JSON.stringify({
      status: "READY",
      customerName: order.customerName,
      readyAt: updated.readyAt?.toISOString(),
    }));

    // Notify display (branch-scoped)
    eventBus.publish(`display:ready:${user.branchId}`, JSON.stringify({
      type: "READY_ADDED",
      id: updated.id,
      displayName: formatDisplayName(updated.customerName),
      createdAt: updated.createdAt.toISOString(),
    }));

    return NextResponse.json({ order: updated });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && ["P2025", "P2002"].includes(e.code)) {
      return NextResponse.json({ error: "Sipariş durumu değişti" }, { status: 409 });
    }
    if (e instanceof Error && e.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return serverError(e);
  }
}

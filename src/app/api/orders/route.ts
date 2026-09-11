import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { orderCreateSchema } from "@/lib/validations";
import { eventBus } from "@/lib/events";
import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { resolveOrderItems } from "@/lib/coffee-menu";
import { customerNameKey } from "@/lib/customer-name";

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    const where: Prisma.OrderWhereInput = { branchId: user.branchId, status: { in: ["WAITING", "READY"] } };
    if (status && !["WAITING", "READY"].includes(status)) {
      return NextResponse.json({ error: "Use history for completed orders" }, { status: 400 });
    }
    if (status === "WAITING" || status === "READY") {
      where.status = status;
    }

    const orders = await prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ orders });
  } catch (e) {
    if (e instanceof Error && e.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Sunucu hatası" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const body = await request.json();
    const parsed = orderCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { customerName } = parsed.data;
    let items;
    try { items = parsed.data.items?.length ? resolveOrderItems(parsed.data.items) : undefined; }
    catch { return NextResponse.json({ error: "Geçersiz ürün veya adet" }, { status: 400 }); }

    const trackingToken = crypto.randomBytes(32).toString("hex");

    const order = await prisma.order.create({
      data: {
        branchId: user.branchId,
        customerName,
        customerNameKey: customerNameKey(customerName),
        trackingToken,
        status: "WAITING",
        ...(items ? { items: items.map(item => ({ ...item })) } : {}),
      },
    });

    eventBus.publish(`orders:${user.branchId}`, JSON.stringify({
      type: "ORDER_CREATED",
      order: {
        id: order.id,
        customerName: order.customerName,
        status: order.status,
        createdAt: order.createdAt.toISOString(),
        items: order.items,
      },
    }));

    return NextResponse.json({ order }, { status: 201 });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return NextResponse.json({ error: "Sipariş kaydedilemedi. Tekrar deneyin." }, { status: 409 });
    }
    if (e instanceof Error && e.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Sunucu hatası" }, { status: 500 });
  }
}

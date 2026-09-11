import { NextRequest, NextResponse } from "next/server";
import { serverError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { trackSchema } from "@/lib/validations";
import { findBranchBySlug } from "@/lib/branch";
import { customerNameKey } from "@/lib/customer-name";
import {
  clientIp,
  consumePublicLookupBudget,
  readJson,
  securityError,
} from "@/lib/security";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;

    await consumePublicLookupBudget(clientIp(request), slug);

    const branch = await findBranchBySlug(slug);
    if (!branch) {
      return NextResponse.json(
        { error: "Şube bulunamadı" },
        { status: 404 }
      );
    }

    const body = await readJson(request);
    const parsed = trackSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Adınızı ve soyadınızı girin." },
        { status: 400 }
      );
    }

    const { customerName } = parsed.data;

    const orders = await prisma.order.findMany({
      where: {
        branchId: branch.id,
        customerNameKey: customerNameKey(customerName),
        status: { in: ["WAITING", "READY"] },
      },
      select: {
        id: true,
        customerName: true,
        createdAt: true,
        trackingToken: true,
        status: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });

    if (!orders.length) {
      return NextResponse.json(
        { error: "Bu ad soyadla aktif sipariş bulunamadı. Kasada verdiğiniz adı ve soyadı kontrol edin." },
        { status: 404 }
      );
    }

    return NextResponse.json({ orders });
  } catch (e) {
    const securityResponse = securityError(e);
    if (securityResponse) return securityResponse;
    return serverError(e);
  }
}

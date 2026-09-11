import { NextRequest, NextResponse } from "next/server";
import { serverError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { clientIp, consumePublicLookupBudget, securityError } from "@/lib/security";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    await consumePublicLookupBudget(clientIp(request), "branding");

    const { slug } = await params;

    const branch = await prisma.branch.findUnique({
      where: { slug },
      select: {
        id: true,
        name: true,
        active: true,
        business: {
          select: {
            id: true,
            name: true,
            slug: true,
            active: true,
            logoUrl: true,
            primaryColor: true,
            trackingTitle: true,
            readyMessage: true,
          },
        },
      },
    });

    if (!branch || !branch.active || !branch.business.active) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({
      branch: {
        id: branch.id,
        name: branch.name,
        active: branch.active,
      },
      business: branch.business,
    });
  } catch (e) {
    const securityResponse = securityError(e);
    if (securityResponse) return securityResponse;
    return serverError(e);
  }
}

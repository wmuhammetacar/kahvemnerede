import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateRange } from "@/lib/reports";
import { getSummary } from "@/lib/reports-query";

// Counter statistics are restricted to the signed-in staff member's branch.
export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const branch = await prisma.branch.findUniqueOrThrow({where:{id:user.branchId},select:{timezone:true}});
    const { start, end } = formatDateRange("today",branch.timezone);
    const summary = await getSummary([user.branchId],start,end);
    return NextResponse.json({total:summary.total,avgPreparationMs:summary.avgPreparationMs});
  } catch(error) {
    return NextResponse.json({error:"Özet yüklenemedi"},{status:error instanceof Error && error.message === "UNAUTHORIZED" ? 401 : 500});
  }
}

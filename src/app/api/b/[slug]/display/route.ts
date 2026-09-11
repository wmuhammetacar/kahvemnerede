import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { eventBus, acquireDisplayConnection, releaseDisplayConnection } from "@/lib/events";
import { findBranchBySlug } from "@/lib/branch";
import { formatDisplayName } from "@/lib/customer-name";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const branch = await findBranchBySlug(slug);
  if (!branch) {
    return new Response("Not found", { status: 404 });
  }

  if (!acquireDisplayConnection(branch.id)) {
    return new Response(
      JSON.stringify({ error: "Çok fazla bağlantı. Lütfen kısa süre sonra tekrar deneyin." }),
      { status: 429, headers: { "Content-Type": "application/json", "Retry-After": "30" } }
    );
  }

  const encoder = new TextEncoder();

  const readyOrders = await prisma.order.findMany({
    where: { branchId: branch.id, status: "READY" },
    select: { id: true, customerName: true, createdAt: true },
    orderBy: { readyAt: "asc" },
  });

  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    releaseDisplayConnection(branch.id);
  };

  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(
        encoder.encode(
          `data: ${JSON.stringify({
            type: "init",
            orders: readyOrders.map(({ customerName, ...order }) => ({
              ...order,
              displayName: formatDisplayName(customerName),
            })),
          })}\n\n`
        )
      );

      const channel = `display:ready:${branch.id}`;

      const unsubscribe = eventBus.subscribe(channel, (data) => {
        try {
          controller.enqueue(encoder.encode(`data: ${data}\n\n`));
        } catch {
          unsubscribe();
          release();
        }
      });

      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: heartbeat\n\n`));
        } catch {
          clearInterval(heartbeat);
          unsubscribe();
          release();
        }
      }, 30000);

      // Release immediately when the client disconnects instead of waiting up
      // to one heartbeat interval for a failed enqueue.
      const cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
        release();
      };
      request.signal.addEventListener("abort", cleanup);

      const originalClose = controller.close.bind(controller);
      controller.close = () => {
        request.signal.removeEventListener("abort", cleanup);
        cleanup();
        originalClose();
      };
    },
    cancel() {
      release();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

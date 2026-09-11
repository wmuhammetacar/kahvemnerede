import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { eventBus, acquireTrackStream, releaseTrackStream } from "@/lib/events";
import { clientIp, consumeStreamConnectBudget, securityError } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;

  try {
    await consumeStreamConnectBudget(clientIp(request));
  } catch (e) {
    const response = securityError(e);
    if (response) return response;
    throw e;
  }

  const order = await prisma.order.findUnique({
    where: { trackingToken: token },
    select: { customerName: true, status: true, createdAt: true, readyAt: true, branch: { select: { slug: true } } },
  });

  if (!order) {
    return new Response("Not found", { status: 404 });
  }

  if (!acquireTrackStream(token)) {
    return new Response(JSON.stringify({ error: "Çok fazla bağlantı." }), {
      status: 429,
      headers: { "Content-Type": "application/json", "Retry-After": "30" },
    });
  }

  const encoder = new TextEncoder();
  let closed = false;
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    releaseTrackStream(token);
  };

  const stream = new ReadableStream({
    start(controller) {
      // Send initial state
      controller.enqueue(
        encoder.encode(
          `data: ${JSON.stringify({
            customerName: order.customerName,
            createdAt: order.createdAt,
            readyAt: order.readyAt,
            branchSlug: order.branch.slug,
            status: order.status,
          })}\n\n`
        )
      );

      const channel = `track:${token}`;

      const unsubscribe = eventBus.subscribe(channel, (data) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${data}\n\n`));
        } catch {
          unsubscribe();
        }
      });

      // Heartbeat every 25 seconds
      const heartbeat = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`: heartbeat\n\n`));
        } catch {
          clearInterval(heartbeat);
          unsubscribe();
        }
      }, 25000);

      // Cleanup on abort
      request.signal.addEventListener("abort", () => {
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        release();
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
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

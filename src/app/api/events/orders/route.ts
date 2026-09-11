import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth";
import { eventBus, acquireOrderStream, releaseOrderStream } from "@/lib/events";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  let user;
  try {
    user = await requireAuth(request);
  } catch {
    return new Response("Unauthorized", { status: 401 });
  }

  if (!acquireOrderStream(user.id)) {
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
    releaseOrderStream(user.id);
  };

  const stream = new ReadableStream({
    start(controller) {
      const channel = `orders:${user.branchId}`;

      // Send initial connection message
      controller.enqueue(
        encoder.encode(`data: ${JSON.stringify({ type: "connected" })}\n\n`)
      );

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

      // Cleanup on close
      const cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
        release();
      };

      request.signal.addEventListener("abort", () => {
        closed = true;
        cleanup();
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

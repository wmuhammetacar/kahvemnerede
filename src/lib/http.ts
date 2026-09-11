import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

// Logs an unexpected failure with a correlation id and returns a generic 500.
// Route-specific handling (validation, conflicts, security) stays in the route;
// this only replaces the silent `Sunucu hatası` fallback.
export function serverError(error: unknown): NextResponse {
  const requestId = randomUUID();
  console.error(`[request:${requestId}]`, error);
  return NextResponse.json(
    { error: "Sunucu hatası" },
    { status: 500, headers: { "x-request-id": requestId } }
  );
}

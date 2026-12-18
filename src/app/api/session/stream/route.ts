import { getGameStateAsync } from "@/lib/session-store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const STREAM_LIFETIME_MS = 25_000;
const HEARTBEAT_MS = 5_000;

export async function GET(request: Request) {
  const encoder = new TextEncoder();
  const initialState = await getGameStateAsync();

  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let lifetimeTimer: ReturnType<typeof setTimeout> | null = null;
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const safeEnqueue = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (heartbeatTimer) clearInterval(heartbeatTimer);
        if (lifetimeTimer) clearTimeout(lifetimeTimer);
        try {
          controller.close();
        } catch {
          // Stream ya cerrado
        }
      };

      safeEnqueue("retry: 1500\n\n");
      safeEnqueue(`data: ${JSON.stringify(initialState)}\n\n`);

      heartbeatTimer = setInterval(() => {
        safeEnqueue(`: ping ${Date.now()}\n\n`);
      }, HEARTBEAT_MS);

      lifetimeTimer = setTimeout(() => {
        cleanup();
      }, STREAM_LIFETIME_MS);

      request.signal.addEventListener("abort", cleanup, { once: true });
    },
    cancel() {
      closed = true;
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (lifetimeTimer) clearTimeout(lifetimeTimer);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

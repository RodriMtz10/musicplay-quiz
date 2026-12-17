import { getGameState, subscribeGameState } from '@/lib/session-store';

export async function GET(request: Request) {
  const encoder = new TextEncoder();

  let isClosed = false;
  let keepAlive: ReturnType<typeof setInterval> | null = null;
  let unsubscribe: (() => void) | null = null;

  const cleanup = () => {
    if (isClosed) return;
    isClosed = true;
    if (keepAlive) {
      clearInterval(keepAlive);
      keepAlive = null;
    }
    if (unsubscribe) {
      unsubscribe();
      unsubscribe = null;
    }
  };

  const stream = new ReadableStream({
    start(controller) {
      const safeEnqueue = (chunk: string) => {
        if (isClosed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };

      // Enviar estado inicial al conectarse
      safeEnqueue(`data: ${JSON.stringify(getGameState())}\n\n`);

      unsubscribe = subscribeGameState((state) => {
        safeEnqueue(`data: ${JSON.stringify(state)}\n\n`);
      });

      keepAlive = setInterval(() => {
        safeEnqueue(': keepalive\n\n');
      }, 15000);

      request.signal.addEventListener('abort', cleanup);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}

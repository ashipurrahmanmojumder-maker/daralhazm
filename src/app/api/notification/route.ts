import { getSessionUserId } from "@/src/lib/session";
import { isAdmin } from "@/src/lib/isAdmin";
import { prisma } from "@/src/lib/db";

export async function GET(req: Request) {
  const actor = await getSessionUserId();
  if (!actor) return new Response("Unauthorized", { status: 401 });
  if ((await isAdmin(actor)).role !== "ADMIN") return new Response("Forbidden", { status: 403 });
  let cursor: { id: string; createdAt: Date } | null = null;
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  let closed = false;
  let close: () => void;

  const stream = new ReadableStream({
    start(controller) {
      close = () => {
        if (closed) return;
        closed = true;
        clearTimeout(timer);
        clearTimeout(deadline);
        req.signal.removeEventListener("abort", close);
        try { controller.close(); } catch {}
      };
      const poll = async () => {
        if (closed || req.signal.aborted) return close();
        try {
          const notifications = await prisma.notification.findMany({
            where: cursor ? { OR: [
              { createdAt: { gt: cursor.createdAt } },
              { createdAt: cursor.createdAt, id: { gt: cursor.id } },
            ] } : { createdAt: { gte: initialWindow } },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            take: 50,
          });

          for (const n of notifications) {
            if (req.signal.aborted || closed) break;

            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(n)}\n\n`)
            );

            cursor = { id: n.id, createdAt: n.createdAt };
          }
        } catch {
          if (!closed && !req.signal.aborted) console.error("[notifications] Poll failed");
          return close();
        }
        if (!closed) timer = setTimeout(poll, 2000);
      };
      const initialWindow = new Date(Date.now() - 30_000);
      req.signal.addEventListener("abort", close, { once: true });
      deadline = setTimeout(close, 30_000);
      void poll();
    },
    cancel() { close(); },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "private, no-store, no-transform",
      Connection: "keep-alive",
    },
  });
}

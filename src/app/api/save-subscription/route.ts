import { z } from "zod";
import { prisma } from "@/src/lib/db";
import { verifyCsrf } from "@/src/lib/csrf";
import { rateLimit } from "@/src/lib/ratelimit";
import { getSessionUserId } from "@/src/lib/session";
import { isAdmin } from "@/src/lib/isAdmin";
import { isPushEndpoint } from "@/src/lib/push-endpoint";
import { getWebPush } from "@/src/lib/webpush";

const subscriptionInput = z.object({
  endpoint: z.string().url().max(2048).refine(isPushEndpoint),
  keys: z.object({
    auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}$/),
  }),
});

export async function POST(req: Request) {
  const actor = await getSessionUserId();
  if (!actor) return Response.json({ error: "Authentication required" }, { status: 401 });
  if ((await isAdmin(actor)).role !== "ADMIN" || !(await verifyCsrf())) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    if (!(await rateLimit(`push-subscription:${actor}`, 5, "1 m"))) {
      return Response.json({ error: "Too many requests" }, { status: 429 });
    }
    const parsed = subscriptionInput.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "Invalid subscription" }, { status: 400 });
    getWebPush();

    const { endpoint, keys } = parsed.data;
    // The endpoint is a capability. Re-registering it must not replace its keys.
    await prisma.pushSubscription.upsert({ where: { endpoint }, update: {}, create: { endpoint, keys } });
    return Response.json({ ok: true }, { status: 201 });
  } catch {
    return Response.json({ error: "Subscription unavailable" }, { status: 503 });
  }
}

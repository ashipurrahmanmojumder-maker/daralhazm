import { z } from "zod";
import { verifyCsrf } from "@/src/lib/csrf";
import { getSessionUserId } from "@/src/lib/session";
import { isAdmin } from "@/src/lib/isAdmin";
import { rateLimit } from "@/src/lib/ratelimit";
import { prisma } from "@/src/lib/db";
import { invalidateProducts } from "@/src/lib/catalog-cache";
import { applyCod } from "@/src/lib/cod-transition";
import { previewCodEnabled } from "@/src/lib/preview-cod";

const orderId = z.string().min(1).max(128);
const command = {
  orderId, requestKey: z.string().uuid(), confirmed: z.literal(true),
  expected: z.enum(["PENDING", "PROCESSING", "SHIPPED", "DELIVERED"]),
};
const actions = z.union([
  z.strictObject({ action: z.literal("inspect"), orderId }),
  z.strictObject({ ...command, action: z.enum(["PROCESSING", "SHIPPED", "DELIVERED"]) }),
  z.strictObject({ ...command, action: z.literal("CANCELLED"), reason: z.string().trim().min(3).max(240),
    legacyVerified: z.boolean() }),
  z.strictObject({ ...command, action: z.literal("COLLECT"), receivedMinor: z.number().int().min(0).max(99_999_999),
    courierReference: z.string().trim().min(1).max(120),
    correctionReason: z.string().trim().min(3).max(240).optional() }),
]);

function reply(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  try {
    if (!(await verifyCsrf())) return reply({ error: "Request verification failed" }, 403);
    const actor = await getSessionUserId();
    if (!actor) return reply({ error: "Sign in required" }, 401);
    if ((await isAdmin(actor)).role !== "ADMIN") return reply({ error: "Administrator required" }, 403);
    const parsed = actions.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return reply({ error: "Invalid order action" }, 400);
    const input = parsed.data;
    if (!previewCodEnabled()) return input.action === "inspect"
      ? reply({ enabled: false }) : reply({ error: "COD controls disabled" }, 403);
    const read = input.action === "inspect";
    if (!(await rateLimit(`admin-cod:${read ? "read" : "write"}:${actor}`, read ? 60 : 10, "1 m"))) {
      return reply({ error: "Too many requests" }, 429);
    }
    const conflict = () => reply({ error: "Check order status and inventory before retrying" }, 409);
    if (input.action === "inspect") {
      const order = await prisma.order.findUnique({
        where: { id: input.orderId, paymentMethod: "COD" },
        select: {
          items: { select: { inventoryReservation: { select: { orderItemId: true } } } },
          codEvents: { orderBy: [{ createdAt: "desc" }, { requestKey: "asc" }], take: 100 },
        },
      });
      return order ? reply({ enabled: true, legacy: order.items.every(i => !i.inventoryReservation),
        events: order.codEvents }) : conflict();
    }
    const outcome = await prisma.$transaction(tx => applyCod(tx, actor, input));
    if (!outcome) return input.action === "COLLECT"
      ? reply({ error: "Check delivery and receipt history. Duplicate amounts for the same reference are blocked. A changed amount requires a correction reason." }, 409)
      : conflict();
    if (outcome === "CANCELLED") await invalidateProducts();
    return reply({ outcome });
  } catch {
    return reply({ error: "COD action unavailable. Refresh the order to check its state." }, 503);
  }
}

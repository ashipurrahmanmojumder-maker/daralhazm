import { getSessionUserId } from "@/src/lib/session";
import { isAdmin } from "@/src/lib/isAdmin";
import { prisma } from "@/src/lib/db";
import { verifyCsrf } from "@/src/lib/csrf";

export async function POST() {
  if (!(await verifyCsrf())) return new Response("CSRF", { status: 403 });
  const actor = await getSessionUserId();
  if (!actor) return new Response("Unauthorized", { status: 401 });
  if ((await isAdmin(actor)).role !== "ADMIN") return new Response("Forbidden", { status: 403 });
  await prisma.notification.updateMany({
    where: { read: false },
    data: { read: true },
  });

  return new Response(JSON.stringify({ success: true }), { status: 200 });
}

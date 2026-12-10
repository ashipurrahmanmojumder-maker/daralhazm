import { z } from "zod";
import { verifyCsrf } from "@/src/lib/csrf";
import { prisma } from "@/src/lib/db";
import { isAdmin } from "@/src/lib/isAdmin";
import { getSessionUserId } from "@/src/lib/session";

const reorderInput = z.array(z.object({
  id: z.string().min(1).max(128),
  order: z.number().int().positive(),
})).min(1).max(100).refine((slides) =>
  new Set(slides.map((slide) => slide.id)).size === slides.length &&
  slides.every((slide, index) => slide.order === index + 1)
);

export async function POST(request: Request) {
  const actor = await getSessionUserId();
  if (!actor) return new Response("Unauthorized", { status: 401 });
  if ((await isAdmin(actor)).role !== "ADMIN" || !(await verifyCsrf())) {
    return new Response("Forbidden", { status: 403 });
  }
  const input = reorderInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return new Response("Invalid slide order", { status: 400 });

  try {
    await prisma.$transaction(input.data.map(({ id, order }) =>
      prisma.heroSlide.update({ where: { id }, data: { order } })
    ));
    return Response.json({ ok: true });
  } catch {
    return new Response("Could not save slide order", { status: 503 });
  }
}

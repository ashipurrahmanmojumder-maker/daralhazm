import { getSessionUserId } from "@/src/lib/session";
import { isAdmin } from "@/src/lib/isAdmin";
import { prisma } from "@/src/lib/db";
import { NextResponse } from "next/server";
import { verifyCsrf } from "@/src/lib/csrf";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const actor = await getSessionUserId();
  if (!actor) return new Response("Unauthorized", { status: 401 });
  if ((await isAdmin(actor)).role !== "ADMIN") return new Response("Forbidden", { status: 403 });
  if (!(await verifyCsrf())) return new Response("CSRF", { status: 403 });
  const resolveParams = await params;
  const id = resolveParams.id;
  try {
    const { published } = await req.json();

    if (typeof published !== "boolean") {
      return NextResponse.json(
        { error: "Invalid 'published' value. Must be boolean." },
        { status: 400 }
      );
    }

    const slide = await prisma.heroSlide.update({
      where: { id: id },
      data: { published },
    });
    return NextResponse.json(slide);
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to update publish state" },
      { status: 500 }
    );
  }
}

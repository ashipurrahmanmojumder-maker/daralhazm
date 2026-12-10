import { getSessionUserId } from "@/src/lib/session";
import { isAdmin } from "@/src/lib/isAdmin";
import { prisma } from "@/src/lib/db";
import { NextResponse } from "next/server";
import { isPlaceholderDatabase } from "@/src/lib/environment";
import { verifyCsrf } from "@/src/lib/csrf";

export async function GET(request: Request) {
  const includeDrafts = new URL(request.url).searchParams.get("scope") === "admin";
  if (includeDrafts) {
    const actor = await getSessionUserId();
    if (!actor) return new Response("Unauthorized", { status: 401 });
    if ((await isAdmin(actor)).role !== "ADMIN") return new Response("Forbidden", { status: 403 });
  }
  if (isPlaceholderDatabase()) return NextResponse.json([]);
  try {
    const slides = await prisma.heroSlide.findMany({
      where: includeDrafts ? undefined : { published: true },
      orderBy: { order: "asc" },
    });
    return NextResponse.json(slides, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch slides" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  if (!(await verifyCsrf())) return new Response("CSRF", { status: 403 });
  const actor = await getSessionUserId();
  if (!actor) return new Response("Unauthorized", { status: 401 });
  if ((await isAdmin(actor)).role !== "ADMIN") return new Response("Forbidden", { status: 403 });
  try {
    const body = await req.json();

    const slide = await prisma.heroSlide.create({
      data: {
        title: body.title,
        subtitle: body.subtitle,
        description: body.description,
        imageUrl: body.imageUrl,
        order: Number(body.order),
        published: body.published ?? false,
        buttons: body.buttons ?? [],
      },
    });
    return NextResponse.json(slide);
  } catch {
    return NextResponse.json(
      { error: "Failed to create slide" },
      { status: 500 }
    );
  }
}

import { prisma } from "@/src/lib/db";
import { getSessionUserId } from "@/src/lib/session";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const userId = await getSessionUserId({ rotate: true });

    if (!userId)
      return NextResponse.json(null, { status: 200, headers: { "Cache-Control": "no-store" } });

    const user = await prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        phoneNumber: true,
        email: true,
        emailVerified: true,
        address: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user)
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    return NextResponse.json(user, { status: 200, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

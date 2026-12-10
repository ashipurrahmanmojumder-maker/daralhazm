
import { randomToken, sha256 } from "@/src/lib/crypto";
import { verifyCsrf } from "@/src/lib/csrf";
import { prisma } from "@/src/lib/db";
import { isEmailConfigured, sendMail } from "@/src/lib/email";
import { emailLocale, verificationEmail } from "@/src/lib/transactional-email";
import { hashPassword } from "@/src/lib/password";
import { rateLimit } from "@/src/lib/ratelimit";
import { registerSchema } from "@/src/lib/zod";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
    if (!(await verifyCsrf())) return NextResponse.json({ error: 'CSRF' }, { status: 403 });
    const ip = req.headers.get('x-forwarded-for') || 'ip';

    try {
        if (!(await rateLimit(`reg:${ip}`, 3, "5 m"))) return NextResponse.json({ error: 'rate limit reached' }, { status: 429 });
    } catch {
        return NextResponse.json({ error: 'Registration is temporarily unavailable' }, { status: 503 });
    }

    const body = await req.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: 'invalid' }, { status: 400 });
    if (!isEmailConfigured() || !process.env.APP_URL || !URL.canParse(process.env.APP_URL)) {
        return NextResponse.json({ error: 'Registration is temporarily unavailable' }, { status: 503 });
    }

    const { email, password, firstName, lastName, phoneNumber } = parsed.data;

    const raw = randomToken(32);
    let message: ReturnType<typeof verificationEmail>;
    try {
        const link = new URL("/auth/verify", process.env.APP_URL);
        link.hash = new URLSearchParams({ token: raw }).toString();
        message = verificationEmail(link.href, firstName + " " + lastName, emailLocale(req.headers.get("accept-language")));
    } catch {
        return NextResponse.json({ error: 'Registration is temporarily unavailable' }, { status: 503 });
    }

    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) return NextResponse.json({ error: 'user exists' }, { status: 409 });

    const user = await prisma.user.create({
        data: {
            email, passwordHash: await hashPassword(password), firstName, lastName, phoneNumber,
            EmailVerificationToken: {
                create: { tokenHash: sha256(raw), expiresAt: new Date(Date.now() + 15 * 60 * 1000) },
            },
        },
        select: { id: true },
    });
    try {
        await sendMail({ to: email, ...message }, `verify-email/${user.id}`);
    } catch {
        return NextResponse.json({ error: 'Verification email could not be sent' }, { status: 503 });
    }
    return NextResponse.json({ ok: true });
}

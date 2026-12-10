// app/api/auth/request-password-reset/route.ts
import { NextResponse } from 'next/server';
import { prisma } from '@/src/lib/db';
import { resetRequestSchema } from '@/src/lib/zod';
import { randomToken, sha256, generateResetCode, digestResetCode } from '@/src/lib/crypto';
import { sendPasswordResetEmail } from '@/src/lib/email';
import { rateLimit } from '@/src/lib/ratelimit';
import { emailLocale } from '@/src/lib/transactional-email';

export async function POST(req: Request) {
    const parsed = resetRequestSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });

    try {
        const ip = req.headers.get('x-forwarded-for') || 'ip';
        if (!(await rateLimit(`reset:${ip}`, 3, "5 m"))) return NextResponse.json({ error: 'rate' }, { status: 429 });
    } catch {
        console.error('[password-recovery] Request rate limiter unavailable');
        return NextResponse.json({ error: 'unavailable' }, { status: 503 });
    }

    let stage = 'account lookup';
    try {
        const { email } = parsed.data;
        const user = await prisma.user.findUnique({ where: { email } });

        // Always respond ok to avoid user enumeration
        if (!user) return NextResponse.json({ ok: true });

        // Generate both token (for security) and 6-digit code (for user)
        const raw = randomToken(32);
        const tokenHash = sha256(raw);
        const resetCode = generateResetCode();

        stage = 'reset token creation';
        await prisma.passwordResetToken.create({
            data: {
                userId: user.id,
                tokenHash,
                resetCode: digestResetCode(user.id, resetCode),
                expiresAt: new Date(Date.now() + 15 * 60 * 1000)
            }
        });

        stage = 'email delivery';
        await sendPasswordResetEmail(user.email, resetCode, user.firstName, emailLocale(req.headers.get("accept-language")), tokenHash);
        return NextResponse.json({ ok: true });
    } catch {
        console.error(`[password-recovery] Failed during ${stage}`);
        return NextResponse.json({ ok: true });
    }
}

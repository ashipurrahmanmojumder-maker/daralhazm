// app/api/auth/reset-password/route.ts
import { NextResponse } from 'next/server';
import { prisma } from '@/src/lib/db';
import { resetPasswordWithCodeSchema } from '@/src/lib/zod';
import { hashPassword } from '@/src/lib/password';
import { rateLimit } from '@/src/lib/ratelimit';
import { digestResetCode } from '@/src/lib/crypto';

export async function POST(req: Request) {
    try {
        const ip = req.headers.get('x-forwarded-for') || '0.0.0.0';
        if (!(await rateLimit(`reset-password:${ip}`, 5, "5 m"))) {
            return NextResponse.json({ error: 'rate' }, { status: 429 });
        }

        const { email, code, password } = resetPasswordWithCodeSchema.parse(await req.json());

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
            return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
        }

        const resetToken = await prisma.passwordResetToken.findFirst({
            where: {
                userId: user.id,
                resetCode: digestResetCode(user.id, code),
                usedAt: null,
                expiresAt: { gte: new Date() }
            }
        });

        if (!resetToken) {
            return NextResponse.json({ error: 'Invalid or expired code' }, { status: 400 });
        }

        const now = new Date();
        const passwordHash = await hashPassword(password);

        await prisma.$transaction(async (transaction) => {
            const consumed = await transaction.passwordResetToken.updateMany({
                where: {
                    id: resetToken.id,
                    usedAt: null,
                    expiresAt: { gte: now },
                },
                data: { usedAt: now },
            });
            if (consumed.count !== 1) {
                throw new Error('Invalid or expired code');
            }

            await transaction.user.update({
                where: { id: user.id },
                data: { passwordHash }
            });
            await transaction.session.updateMany({
                where: { userId: user.id },
                data: { revoked: true }
            });
        });

        return NextResponse.json({ ok: true });
    } catch {
        return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }
}

// app/api/auth/verify-email/route.ts
import { NextResponse } from 'next/server';
import { prisma } from '@/src/lib/db';
import { sha256 } from '@/src/lib/crypto';
import { verifySchema } from '@/src/lib/zod';

export async function POST(req: Request) {
    try {
        const { token } = verifySchema.parse(await req.json());

        const th = sha256(token);
        const valid = await prisma.$transaction(async (transaction) => {
            const now = new Date();
            const row = await transaction.emailVerificationToken.findUnique({ where: { tokenHash: th } });
            if (!row || row.usedAt || row.expiresAt <= now) return false;
            const consumed = await transaction.emailVerificationToken.updateMany({
                where: { tokenHash: th, usedAt: null, expiresAt: { gt: now } },
                data: { usedAt: now },
            });
            if (consumed.count !== 1) return false;
            await transaction.user.update({ where: { id: row.userId }, data: { emailVerified: true } });
            return true;
        });
        return valid
            ? NextResponse.json({ ok: true })
            : NextResponse.json({ error: 'bad_token' }, { status: 400 });
    } catch {
        return NextResponse.json({ ok: false }, { status: 500 });
    }
}

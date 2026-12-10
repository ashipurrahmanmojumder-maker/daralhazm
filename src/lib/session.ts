import { prisma } from './db';
import { randomToken, sha256 } from './crypto';
import { setCookie, clearCookie, SESSION_COOKIE, getCookie } from './cookies';
import { headers } from 'next/headers';

const SESSION_TTL = 60 * 60 * 24 * 7; // 7 days
const ROTATION_INTERVAL_MS = 24 * 60 * 60 * 1000;

export async function createSession(userId: string) {
    const raw = randomToken(32);
    const tokenHash = sha256(raw);
    const h = await headers();
    const ua = h.get('user-agent') || '';
    const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || '0.0.0.0';

    await prisma.session.create({
        data: {
            userId,
            tokenHash,
            expiresAt: new Date(Date.now() + SESSION_TTL * 1000),
            userAgent: ua, ip,
        }
    });
    await setCookie(SESSION_COOKIE, raw, SESSION_TTL);
}

export async function getSessionUserId({ rotate = false } = {}) {
    const raw = await getCookie(SESSION_COOKIE);
    if (!raw) return null;
    const tokenHash = sha256(raw);
    const s = await prisma.session.findUnique({ where: { tokenHash } });
    const now = new Date();
    if (!s || s.revoked || s.expiresAt <= now) return null;

    // Rotate only in the session route, where the response can set cookies.
    if (rotate && now.getTime() - s.lastRotatedAt.getTime() >= ROTATION_INTERVAL_MS) {
        const nextToken = randomToken(32);
        const updated = await prisma.session.updateMany({
            where: { id: s.id, tokenHash, revoked: false, expiresAt: { gt: now } },
            data: { tokenHash: sha256(nextToken), lastRotatedAt: now },
        });
        if (updated.count !== 1) return null;
        const remainingSeconds = Math.ceil((s.expiresAt.getTime() - now.getTime()) / 1000);
        await setCookie(SESSION_COOKIE, nextToken, remainingSeconds);
    }
    return s.userId;
}

export async function revokeSession() {
    const raw = await getCookie(SESSION_COOKIE);
    if (raw) {
        const session = await prisma.session.findUnique({
            where: { tokenHash: sha256(raw) },
            select: { id: true },
        });
        if (session) {
            await prisma.session.updateMany({ where: { id: session.id }, data: { revoked: true } });
        }
    }
    await clearCookie(SESSION_COOKIE);
}

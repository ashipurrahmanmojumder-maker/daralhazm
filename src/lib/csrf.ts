import { randomBytes, createHmac, timingSafeEqual } from 'crypto';
import { cookies, headers } from 'next/headers';

const CSRF_COOKIE = '__host.csrf';
function getSecret() {
    const secret = process.env.CSRF_COOKIE_SECRET;
    if (!secret || Buffer.byteLength(secret) < 32) throw new Error('CSRF secret unavailable');
    return secret;
}
function equal(a: string, b: string) {
    const x = Buffer.from(a), y = Buffer.from(b);
    return x.length === y.length && timingSafeEqual(x, y);
}
function sign(nonce: string, secret: string) {
    return createHmac('sha256', secret).update(nonce).digest('base64url');
}
export async function issueCsrf() {
    const c = await cookies();
    const nonce = randomBytes(32).toString('base64url');
    const token = nonce + '.' + sign(nonce, getSecret());
    c.set(CSRF_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/' });
    return token;
}
export async function verifyCsrf() {
    try {
        const c = await cookies();
        const h = await headers();
        const cookie = c.get(CSRF_COOKIE)?.value;
        const header = h.get('x-csrf-token');
        if (!cookie || !header || !/^[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}$/.test(cookie) || !equal(cookie, header)) return false;
        const [nonce, signature] = cookie.split('.');
        return equal(signature, sign(nonce, getSecret()));
    } catch {
        return false;
    }
}

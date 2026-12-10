// app/api/auth/login/route.ts
import { NextResponse } from 'next/server';
import { prisma } from '@/src/lib/db';
import { verifyPassword } from '@/src/lib/password';
import { loginSchema } from '@/src/lib/zod';
import { createSession } from '@/src/lib/session';
import { rateLimit } from '@/src/lib/ratelimit';
import { verifyCsrf } from '@/src/lib/csrf';
import { loginDestination } from '@/src/lib/login-destination';

export async function POST(req: Request) {
    try {
        if (!(await verifyCsrf())) return NextResponse.json({ error: 'CSRF' }, { status: 403 });
        const ip = req.headers.get('x-forwarded-for') || '0.0.0.0';

        if (!(await rateLimit(`login:${ip}`, 5, "1 m"))) return NextResponse.json({ error: 'rate limit reached' }, { status: 429 });

        const body = await req.json();
        const { email, password } = loginSchema.parse(body);

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });

        const ok = await verifyPassword(user.passwordHash, password);
        if (!ok) return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });

        if (!user.emailVerified) return NextResponse.json({ error: 'Email unverified' }, { status: 403 });

        await createSession(user.id);
        return NextResponse.json({ ok: true, role: user.role, redirectTo: loginDestination(user.role, body.callbackUrl) }, {
            headers: { 'Cache-Control': 'no-store' },
        });
    } catch {
        return NextResponse.json({ ok: false }, { status: 500 })
    }
}

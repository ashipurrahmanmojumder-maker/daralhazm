// app/api/auth/logout/route.ts
import { NextResponse } from 'next/server';
import { revokeSession } from '@/src/lib/session';
import { verifyCsrf } from '@/src/lib/csrf';
export async function POST() {
    if (!(await verifyCsrf())) return NextResponse.json({ error: 'Invalid CSRF token' }, { status: 403 });
    try {
        await revokeSession();
        return NextResponse.json({ ok: true });
    } catch {
        return NextResponse.json({ error: 'Logout unavailable' }, { status: 503 });
    }
}

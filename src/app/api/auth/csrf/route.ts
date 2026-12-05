import { NextResponse } from 'next/server';
import { issueCsrf } from '@/src/lib/csrf';
export async function GET() {
    try {
        const token = await issueCsrf();

        return NextResponse.json(token, { headers: { 'Cache-Control': 'no-store' } });
    } catch (error) {
        return NextResponse.json({ message: "Something Wrong" }, { status: 500 })
    }
}

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { isIndexableRequest } from './i18n/indexing';
import { isStorefrontPath, localeCookie, localeHeader, pathHeader, storefrontPath } from './i18n/locale';

function localRedirectUrl(req: NextRequest) {
    const url = req.nextUrl.clone();
    if (process.env.NODE_ENV === "development") {
        const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
        if (host && /^(?:127\.0\.0\.1|localhost)(?::\d{1,5})?$/.test(host)) url.host = host;
    }
    return url;
}

export function middleware(req: NextRequest) {
    const { pathname } = req.nextUrl;
    const path = storefrontPath(pathname);
    const prefixed = path !== pathname;
    const publicRequest = isStorefrontPath(path);
    const canLocalize = publicRequest && (req.method === "GET" || req.method === "HEAD");
    const locale = canLocalize && /^\/ar(?:\/|$)/.test(pathname) ? "ar" : "en";
    const requestHeaders = new Headers(req.headers);
    requestHeaders.delete(localeHeader);
    requestHeaders.delete(pathHeader);
    if (canLocalize) {
        requestHeaders.set(pathHeader, path);
    }
    const forwarded = { request: { headers: requestHeaders } };
    let res: NextResponse;
    if (canLocalize && prefixed) {
        const url = localRedirectUrl(req);
        url.pathname = path;
        res = locale === "ar" ? NextResponse.next(forwarded) : NextResponse.redirect(url, 308);
        if (req.cookies.get(localeCookie)?.value !== locale) {
            res.cookies.set(localeCookie, locale, {
                path: "/", maxAge: 31536000, sameSite: "lax", secure: req.nextUrl.protocol === "https:",
            });
        }
        res.headers.set("Cache-Control", "private, no-store");
    } else if (canLocalize && (pathname === "/checkout/success" || pathname === "/checkout" && req.nextUrl.searchParams.has("orderId")) && req.cookies.get(localeCookie)?.value === "ar") {
        const url = localRedirectUrl(req);
        url.pathname = "/ar" + pathname;
        res = NextResponse.redirect(url, 307);
        res.headers.set("Cache-Control", "private, no-store");
    } else {
        res = NextResponse.next(forwarded);
    }
    if (canLocalize) res.headers.set("Cache-Control", "private, no-store");
    if (!isIndexableRequest(path, locale, req.nextUrl.searchParams)) {
        res.headers.set("X-Robots-Tag", "noindex, nofollow");
    }
    res.headers.set('X-Frame-Options', 'DENY');
    res.headers.set('Content-Security-Policy', "frame-ancestors 'none'; object-src 'none'; base-uri 'self'");
    res.headers.set('X-Content-Type-Options', 'nosniff');
    res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    // HSTS (only if behind HTTPS and apex)
    res.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    return res;
}

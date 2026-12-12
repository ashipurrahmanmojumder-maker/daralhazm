# DAR AL-HAZM PERFUME deployment guide

## Status and safety

This is preparation only. The project has not been deployed to Vercel. No production database, payment provider, email provider, Cloudinary account or Redis service has been connected.

The GitHub repository is `https://github.com/ashipurrahmanmojumder-maker/daralhazm`. Deploy only after separate authorization and after the blockers below are cleared. Do not reuse credentials or data from the source application's former production services.

## Vercel project settings

- **Framework preset:** Next.js
- **Root directory:** repository root (the folder containing `package.json`)
- **Node.js:** 24.x, with 24.24.0 or newer required
- **Package manager:** pnpm 10.14.0
- **Install command:** `pnpm install --frozen-lockfile`
- **Build command:** `pnpm build`
- **Output directory:** leave the Next.js default

`pnpm build` generates the Prisma client and runs `next build`; it does not apply database migrations. Keep migrations as a separately reviewed operation against the intended database.

## Environment variables

Set secrets through Vercel's encrypted Environment Variables UI, not in Git, README files, build arguments or source code. Add the correct values to each Vercel environment separately. Production and Preview must use separate databases and test payment credentials until production checkout is explicitly approved.

| Variable | Requirement | Notes |
|---|---|---|
| `DATABASE_URL` | Required | Connection string for a dedicated DAR AL-HAZM PostgreSQL database. Never use the original application's database. |
| `DATABASE_URL_UNPOOLED` | Optional | Direct/unpooled connection to the same dedicated database, if provided by the database host. |
| `NEXT_PUBLIC_URL` | Required | Canonical site origin, e.g. `https://your-owned-domain.example`; no trailing path. |
| `NEXT_PUBLIC_BASE_URL` | Required | Same canonical origin used by metadata. |
| `APP_URL` | Required | Same canonical origin used for application links and email callbacks. |
| `YOGA_ENDPOINT` | Required | GraphQL endpoint on the deployed application, e.g. `https://your-owned-domain.example/api/graphql`. |
| `CSRF_COOKIE_SECRET` | Required | Generate a unique high-entropy secret (at least 32 random bytes); do not reuse between environments. |
| `SESSION_COOKIE_NAME` | Optional | Use the project default unless cookie behavior has been reviewed for the chosen domain. |
| `NEXT_PUBLIC_PERFUME_PREVIEW` | Required | Set to `false` in every Vercel environment. Production preview data is additionally blocked by the server-side `NODE_ENV` check. |
| `STRIPE_SECRET_KEY` | Required only when payments are enabled | Use Stripe test credentials for Preview. Do not add live credentials until payment/order flows are reviewed and approved. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Required only when payments are enabled | Match the Stripe environment used by `STRIPE_SECRET_KEY`. |
| `STRIPE_WEBHOOK_SECRET` | Required only when Stripe webhooks are enabled | Use the webhook signing secret for the corresponding environment. |
| `RESEND_API_KEY` | Required only when email is enabled | Use an account owned by DAR AL-HAZM. |
| `RESEND_FROM_EMAIL` | Required only when email is enabled | A sender address on a domain verified by the DAR AL-HAZM-owned Resend account. The application now refuses to send without this value. |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Required only when uploads are enabled | Use a brand-owned Cloudinary account. |
| `NEXT_PUBLIC_CLOUDINARY_API_KEY` | Required only when uploads are enabled | Public identifier for the brand-owned Cloudinary account. |
| `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | Required only when uploads are enabled | Use an appropriately restricted upload preset. |
| `CLOUDINARY_API_SECRET` | Required only when uploads are enabled | Secret; store only in Vercel's encrypted environment settings. |
| `UPSTASH_REDIS_REST_URL` | Optional | Configure only if Redis-backed features are enabled. |
| `UPSTASH_REDIS_REST_TOKEN` | Optional | Secret for the matching brand-owned Upstash database. |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Optional | Public key for Web Push, if enabled. |
| `VAPID_PRIVATE_KEY` | Optional | Secret key matching the VAPID public key. |
| `VAPID_SUBJECT` | Optional | A valid `mailto:` or HTTPS contact controlled by the brand. |

`NODE_ENV` is managed by Vercel; do not override it. `.env.example` contains only empty values or safe local placeholders.

## Pre-deployment checklist

1. Create a dedicated PostgreSQL database and review the Prisma schema/migrations. Test against a non-production environment first; no migration is authorized by this guide.
2. Configure and verify brand-owned service accounts. Do not reuse the original database, Stripe, Resend, Cloudinary or Redis credentials.
3. Keep `NEXT_PUBLIC_PERFUME_PREVIEW=false`. The development fixtures are server-only and guarded by both the development environment and explicit preview flag; the production build was checked with the flag enabled and fixture names were absent from client static chunks.
4. Add approved, licensed campaign and product photography using the exact paths in `STOREFRONT_IMAGE_ASSETS.md`.
5. Review inherited CMS defaults, legal/contact details, testimonials, sender settings and admin content for old-brand data and unverified claims before exposing the site.
6. Run TypeScript, lint and production build checks separately. The existing Next.js build configuration skips integrated type and lint checks.
7. Test authentication, account data, cart persistence, checkout, payment webhooks, order creation, email delivery, uploads and admin authorization against isolated test services.
8. Configure the Vercel project only after explicit deployment authorization. Verify the production URL and environment settings before enabling any live payment or email feature.

## Current blockers

- No isolated development or production database is configured; database-backed behavior has not been validated.
- Full-repository lint has inherited failures (501 errors and 884 warnings on the latest full run), despite clean focused lint on the files changed for this upload.
- Approved perfume photography and brand-owned service credentials are not configured.
- The inherited application contains legacy CMS/schema defaults that require a brand/content review before production.
- Checkout, payment, account, email, upload, webhook and admin flows have not been end-to-end tested against isolated services.

Do not treat a successful build as production readiness. No Vercel deployment or production migration has been performed.

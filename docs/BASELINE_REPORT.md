# DAR AL-HAZM PERFUME Preparation Baseline

Date: 2026-12-05

## Verified workspace

- Repository root: the DAR AL-HAZM PERFUME project folder containing `package.json`.
- This is a local workspace copy. It is not treated as a GitHub-connected repository.
- Existing Next.js application structure and public/admin routes were confirmed.
- No database migration, data deletion or schema change was performed.

## Runtime

- Node.js: `v22.18.0`
- pnpm: `10.14.0`
- Required runtime declared in `package.json`: Node.js `>=22`
- `.nvmrc`: `22`
- Dependencies: installed from `pnpm-lock.yaml`
- 982 locked packages resolved and installed.

## Configuration

- No real `.env` file existed at baseline.
- [`.env.example`](../.env.example) documents variable names only.
- [`.env.local`](../.env.local) was created with localhost and placeholder values for development startup.
- The placeholder database URL points only to `localhost:5432/dar_al_hazm_baseline`.
- Stripe keys are test-style placeholders.
- Redis uses `https://localhost.invalid`.
- No original MiskBlooming database or production payment endpoint was used.

## Verification

- Prisma client generation: passed using a localhost placeholder URL.
- TypeScript: passed with `pnpm exec tsc --noEmit`.
- Production build: passed with placeholder-only environment values.
- Build behavior: Next.js skipped explicit type and lint validation in the existing configuration.
- Development server: running successfully.
- Local URL: `http://localhost:3000`
- Local network address: not retained in project documentation.
- Homepage HTTP check: `200`
- Sitemap HTTP check: `200`
- Database-backed sections fail correctly because no dedicated development database is configured.

### Placeholder fallback verification

- The footer and homepage skip placeholder database calls and use empty fallbacks.
- Store settings and theme GraphQL queries return placeholder-safe values.
- Categories return an empty array in placeholder mode.
- `/api/hero-slides` returns `[]` with HTTP 200 in placeholder mode.
- The homepage continues to return HTTP 200 after these fallbacks.

## Lint baseline

- `pnpm lint` is operational after restoring the existing `eslint-plugin-unused-imports` dependency.
- Baseline lint result: 505 errors and 897 warnings.
- Most findings are unused imports and variables. They should be cleaned in focused reviewable batches.

## Dependency and configuration findings

- The existing lint configuration referenced `eslint-plugin-unused-imports`, which was missing.
- A missing TypeScript import for `socket.io` was removed; no application code used the imported type.
- The registration email call was corrected to match the existing object-based `sendMail` API.
- Dynamic route parameter types for Next.js 15 were corrected in product, hero-slide and invoice routes.
- Existing TipTap packages report a peer-version mismatch: bubble-menu `3.11.0` uses Core/PM `3.2.0`.
- pnpm reports native build scripts for `bufferutil` and `utf-8-validate` as ignored.
- No dependency or package-manager upgrade beyond the existing lockfile was used for application runtime packages.

## Missing configuration

A dedicated development database and real test credentials are still needed for:

- database-backed homepage content
- product and category data
- authentication
- orders and customer accounts
- Redis caching
- Stripe test checkout
- Resend email
- Cloudinary uploads
- Web Push

## Existing application risks

- Type, lint and build configuration currently skips certain validation.
- Stripe payment intent creation accepts an amount that must be reconciled with server-calculated order totals.
- Order ownership and GraphQL authorization require a focused security review.
- There is no test suite or executable baseline coverage.
- Docker copies `.env.production` into the build and runtime image.
- The original flower branding remains throughout the application and is out of scope for this preparation phase.

## Safe next actions

1. Create a dedicated non-production Neon/PostgreSQL database and add its URL to `.env.local`.
2. Confirm an Upstash development Redis instance or disable Redis-dependent features for local content testing.
3. Add Stripe test keys only; do not use production keys.
4. Run a focused lint cleanup in small batches.
5. Establish a Jest test baseline for cart, checkout, auth and order behavior.
6. Begin Phase 2 only after baseline approval.

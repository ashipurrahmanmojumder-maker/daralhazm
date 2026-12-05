# DAR AL-HAZM PERFUME Development Rules

## Scope and workflow

- This is the independent DAR AL-HAZM PERFUME project in `ashipurrahmanmojumder-maker/daralhazm`.
- The application originated from a downloaded storefront codebase; never use its original repository, production database, payment account, email sender, or cloud media account.
- Work in small, reviewable phases. Complete and verify one phase before starting the next.
- Start every phase by inspecting the relevant source files.
- Preserve existing authentication, authorization, cart, checkout, order, payment, delivery and admin functionality.
- Phases 2–2.2 are complete. Phase 3.1 authorizes the initial push to the repository above only; Vercel deployment and Phase 3 catalog development still require separate approval.
- Do not delete existing database records or run destructive database commands.
- Never connect to the original production database or production Stripe account.
- Never commit secrets, credentials, private invoices, local environment files or real production URLs.
- Never force-push. Push only to the authorized `origin` after checking the branch, status and staged contents.
- Do not deploy to Vercel unless explicitly approved.

## Technology and architecture

- Preserve the Next.js App Router, React, TypeScript, Tailwind, Prisma, PostgreSQL/Neon, GraphQL Yoga, Apollo, Zustand and Stripe architecture.
- Use the existing package manager and lockfile: pnpm.
- Use Node.js 22.x for local development and Docker builds.
- Reuse existing components and server-side business logic.
- Keep server-side pricing, coupon, stock and order-total validation authoritative.
- Keep GraphQL authorization checks server-side.

## Brand and localization

- Treat DAR AL-HAZM PERFUME as a new brand.
- Proposed brand colors are royal green `#142D25`, antique gold `#B69A62`, warm ivory `#F7F3EB`, charcoal `#171717` and sand beige `#D8CBB8`.
- Use centralized brand tokens; do not hardcode branding repeatedly.
- Support English LTR and Arabic RTL with accessible, responsive layouts.
- Do not introduce unsupported claims, fake reviews, awards or guarantees.

## Database and environment

- Database migrations require explicit approval and must use a dedicated development database.
- Prefer additive schema changes and reversible migrations.
- Never run `prisma db push`, reset, migrate deploy or seed against production.
- Use `.env.example` for safe placeholders only; keep real values in ignored local environment files.
- Stripe work must use test mode unless production is explicitly approved.

## Quality

- Maintain TypeScript safety.
- Run TypeScript, lint, build and focused tests before reporting phase completion.
- Test 320, 375, 390, 768, 1024, 1440 and 1920 px widths.
- Preserve loading, error and empty states.
- Avoid unnecessary dependencies, gradients, shadows and visual clutter.
- Update `docs/DEVELOPMENT_PROGRESS.md` after every completed phase.

## Phase 2 storefront rules

- Keep all implementation in the existing Next.js application; do not recreate the repository.
- Preserve real Prisma and GraphQL integration.
- Development preview data is enabled only on the server when both `NODE_ENV=development` and `NEXT_PUBLIC_PERFUME_PREVIEW=true`.
- Never enable fictional preview data in production; keep the server-side environment check.
- Keep preview records in server-only modules; never import them from client components or the real catalogue.
- If visual catalog preview is needed, pass fixtures from a server page only when the development guard is enabled; skip real catalog calls for that preview request.
- Reject preview IDs in the cart, checkout, server order creation and payment-session boundaries.
- Placeholder database and Redis behavior must be development-only; production connection failures must remain visible.
- Use approved/licensed photography. Clearly mark temporary image slots and document exact replacement filenames and dimensions.
- Keep customer-facing DAR AL-HAZM branding centralized rather than renaming internal database fields.
- Do not start database migrations or redesign checkout/admin flows during storefront phases.

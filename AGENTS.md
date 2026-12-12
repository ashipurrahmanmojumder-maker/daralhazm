# DAR AL-HAZM PERFUME

## Architecture and objectives

- Build a premium UAE perfume store in the existing Next.js App Router application. Use React, TypeScript, Tailwind, GraphQL Yoga, Apollo, Zustand, Prisma and Neon PostgreSQL. Preserve existing storefront, accounts, catalog, inventory, cart, checkout, payments, orders, delivery and admin workflows.
- Keep storefront and dashboard routes in their existing route groups. Reuse shared components, brand tokens, server authorization and business logic. Build toward bilingual commerce, SEO, analytics and approved marketing integrations, including AI-assisted features.
- Use Node.js 24.x at or above the approved security patch in .nvmrc, and the pnpm version in package.json. Preserve pnpm-lock.yaml and use a frozen install. Check installed versions before dependency work.

## Workflow and Git

- Read docs/DEVELOPMENT_PROGRESS.md, relevant source and applicable repository guidance before changing code. Work in small, reviewable phases and preserve existing user changes. Update the progress log after completed implementation phases.
- Work from the authorized review branch. Check status, upstream and staged changes before any publication. Never merge into main, force-push, or push without explicit approval and verified deployment safety. Origin is ashipurrahmanmojumder-maker/daralhazm.
- Prefer typed, readable code, existing conventions and minimal dependencies. Keep server modules out of client bundles. Preserve loading, empty and error states; handle retries and concurrent writes consistently.

## Security and environment

- Enforce authentication, role and ownership checks server-side at every protected REST and GraphQL entry point. Validate inputs, protect cookie-authenticated writes against CSRF, rate-limit sensitive operations and keep tokens and customer data out of logs and public errors.
- Keep pricing, inventory, coupons, totals and payment state authoritative on the server. Verify webhook signatures and handle retries idempotently. Use brand-owned test integrations and obtain approval before external writes or enabling paid services.
- Bind checkout orders to the authenticated server session or the guest order path. Protect invoice and dashboard access on the server. Sanitize rich text at render boundaries and keep provider, payment and authentication details out of debug logs.
- Keep .env.local ignored and untracked. Commit only names and safe placeholders in .env.example. Never expose credentials, private invoices, personal information or production connection strings. Verify effective environment values privately, including process overrides.
- Keep fictional catalog fixtures server-only and guarded by NODE_ENV=development and NEXT_PUBLIC_PERFUME_PREVIEW=true. Reject fixture identifiers at cart, checkout, order and payment boundaries. Keep placeholder database and Redis behavior development-only and surface production connection failures.

## Secure Git checkpoints

- Before staging, inspect tracked, staged, untracked and ignored paths. Stage approved files or hunks explicitly and review the resulting index. Scan the worktree, index and relevant local history for credentials, report findings by path and type, and keep credential values out of logs and reports.
- Use ignored scratch storage for private order or payment references, provider logs, invoice exports, database exports and temporary connection files. Keep progress logs free of live identifiers, account details and raw test records. Verify the exact bytes of already applied migrations before staging and recheck staged bytes before commit.
- Treat local commit, GitHub synchronization and deployment as separate approvals. Before a push, verify the remote and exact destination ref, fast-forward status, and that the pushed tree excludes that branch from Vercel Git deployments. Confirm remote project bindings, deploy hooks and CI cannot deploy the checkpoint. Keep main protected and use only the approved review ref.
## Database and migration checkpoint

- Never access production data or bypass database controls. Isolate local development, Vercel Preview and Production on separate branches and credentials. Development uses Neon project plain-sky-08034655, branch br-spring-cell-bbh5y9vs, endpoint ep-lucky-pine-bbofj4f1 and database neondb. Use TLS, pooled DATABASE_URL for application traffic and direct DATABASE_URL_UNPOOLED for Prisma CLI operations. Verify effective hosts and the branch mapping before connecting.
- Before requesting migration approval, run the read-only verifier, Prisma schema validation and migration status. Compare applied history, checksums and live schema with the reviewed SQL. Review destructive DDL, dependencies, data-preserving alternatives and rollback. Prefer additive changes and preserve applied migration history.
- Stop before all migration execution and seeding until expressly approved for the identified development target. Never run db push or database reset. Record the reviewed commit, pending migrations and recovery point before an approved apply. Stop on unexpected state or partial failure and obtain approval before history repair or recovery.
- For migration rehearsals, use an explicitly approved disposable endpoint with no copied customer rows. Verify both process database URLs point to that endpoint before invoking Prisma, since missing variables can fall back to shared-development `.env.local`. Approval for a rehearsal applies only to its disposable target.
- Keep historical-only replay separate from corrective migration rehearsal. Prisma applies all pending files, so use the authorized historical checkout for replay, verify status before applying anything, and obtain approval for any added migration and each database target.

## Testing and release checkpoint

- Run pnpm exec tsc --noEmit, pnpm lint, pnpm test --runInBand, node --test scripts/verify-development-db.test.mjs and pnpm build as applicable. Use verified isolated or local placeholder configuration for build checks. Keep type, lint and security validation enabled and report unresolved failures accurately.
- Run `node --experimental-strip-types --test tests/unit/*.test.mjs` for native Node tests and review `pnpm audit` after lockfile changes. ESLint covers authored sources and excludes the ignored Prisma-generated client output.
- Verify affected storefront and dashboard flows with development fixtures or test-mode services. Cover authorization, CSRF and ownership regressions when those boundaries change.
- Before deployment, verify the Vercel project, Git ref, Node version, CI/build evidence, branch deployment settings and environment-scoped bindings, including legacy database aliases. Keep migration execution outside the application build. Require explicit deployment approval and a rollback plan.
- Before enabling a payment or messaging integration, verify its account configuration with test credentials and exercise retries and unavailable-provider behavior. Treat payment state and email acceptance as separate outcomes. A provider idempotency key has a limited lifetime and does not replace persisted delivery state.

## Storefront quality

- Use centralized design tokens and approved or licensed photography. Clearly identify temporary imagery and document its dimensions and replacement paths. Avoid unsupported claims, fake reviews and awards.
- Support English LTR and Arabic RTL with correct document language and direction, logical CSS, locale-aware AED amounts and dates, translated messages and stable localized URLs.
- Provide localized metadata, canonical and hreflang URLs, accurate Product structured data, sitemap and robots rules. Keep private routes and preview fixtures out of search indexes.
- Optimize images and fonts, limit client JavaScript, paginate large queries, and cache only appropriately scoped content. Preserve data freshness for stock and checkout.
- Use semantic markup, keyboard navigation, visible focus, accessible forms and status messages, usable contrast and reduced-motion support. Verify representative mobile, tablet and desktop widths, including 320, 375, 390, 768, 1024, 1440 and 1920 pixels.

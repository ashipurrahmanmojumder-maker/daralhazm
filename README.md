# DAR AL-HAZM PERFUME

Independent luxury Arabian fragrance storefront for the UAE, with AED pricing and an editorial royal-green, ivory and antique-gold design.

**Current status:** The storefront preview is implemented through Phase 2.2 and the source is published to the authorized GitHub repository. The database is not configured in this workspace; fictional products are development-only visual fixtures and cannot be purchased. No Vercel deployment has been performed.

## Technology

- Next.js 15 App Router, React 19 and TypeScript
- Tailwind CSS
- Prisma and PostgreSQL
- GraphQL Yoga and Apollo Client
- Zustand
- Stripe, Resend, Cloudinary and Upstash integrations (require brand-owned configuration)
- pnpm 10.14.0; Node.js 22 or newer

## Local setup

```powershell
git clone https://github.com/ashipurrahmanmojumder-maker/daralhazm.git
cd daralhazm
pnpm install --frozen-lockfile
Copy-Item .env.example .env.local
```

For the visual preview, use a dedicated local/development database URL or the documented localhost placeholder, then set `NEXT_PUBLIC_PERFUME_PREVIEW=true` in `.env.local`. The preview flag is honored only when `NODE_ENV=development`; leave it `false` in every production environment.

```powershell
pnpm prisma:generate
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). Preview fragrances are fictional, labelled as previews and excluded from product detail, cart, checkout, order and payment flows.

## Verification commands

```powershell
pnpm exec tsc --noEmit
pnpm lint
pnpm build
```

The production build runs its integrated type and lint checks. Run the standalone checks for more focused feedback, and run the mocked security suite with `pnpm test --runInBand`. Use isolated development or placeholder service configuration for local verification. See [the development progress log](./docs/DEVELOPMENT_PROGRESS.md) for current results.

## Environment and integrations

`.env.example` contains only empty values and safe local placeholders. Keep credentials in ignored local environment files or the deployment platform's secret manager; never commit them. Configure a dedicated database and brand-owned Stripe, email, Cloudinary and Redis accounts before enabling those features. Do not use the source application's former production services.

See [docs/DEPLOYMENT_GUIDE.md](./docs/DEPLOYMENT_GUIDE.md) for deployment prerequisites and required Vercel environment variable names. Deployment is not authorized by this guide.

## Photography

No licensed campaign photography is included. The storefront uses clearly identified local SVG placeholders until approved assets are added. Exact filenames, dimensions, folders and intended content are listed in [docs/STOREFRONT_IMAGE_ASSETS.md](./docs/STOREFRONT_IMAGE_ASSETS.md).

## Project structure

- `src/app/` — routes, layouts and API handlers
- `src/components/` — storefront, checkout and dashboard UI
- `src/config/` — brand, preview and image configuration
- `src/data/` — server-only development preview data
- `prisma/` — database schema and migrations
- `docs/` — baseline, development and deployment documentation

Database migrations, production service configuration and Vercel deployment remain pending.

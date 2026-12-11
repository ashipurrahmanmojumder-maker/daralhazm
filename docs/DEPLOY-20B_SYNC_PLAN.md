# DEPLOY-20B · Secure synchronization plan

DAR AL-HAZM PERFUME · 11 December 2026, UAE

**GO for review of the proposed local commit groups. NO-GO for GitHub push until the current external deployment triggers are independently verified and the exact tip receives separate approval. NO-GO for production release.**

## Destination and approval gates

- Local branch and the live GitHub review ref `refs/heads/deploy-06-infrastructure` both point to `b2c6c2d2aea4ff10f2e53aa11f31c2028654a3a4`. The authorized origin is `ashipurrahmanmojumder-maker/daralhazm`. The index is empty and there are zero unpushed commits. The live main ref points to `0a16d6a9216c1c053b1e518d6ad8ee29b32ea072`.
- The current and baseline `vercel.json` disable Git deployment on the exact review branch. GitHub's public API reports zero workflows and neither the review branch nor main has a workflows directory. It reports zero GitHub environments. The GitHub hook endpoint requires authenticated access. Vercel identifies the correct linked repository, lists zero deployments and reports `22.x`. The connector does not expose current project Deploy Hooks or all Git settings. Earlier manual checks are historical evidence. Before any push, obtain fresh read-only owner evidence for Vercel deploy hooks, Git status/dispatch settings and any integrations that can consume this branch, and GitHub repository webhooks. [Vercel Git configuration](https://vercel.com/docs/project-configuration/git-configuration)
- Keep the hosted Node setting on 22.x and verify actual build and functions use **22.24.0 or newer within 22.x** before authorizing deployment. The local `.nvmrc` pins 22.24.0, which does not pin an exact Vercel runtime patch. Use the repository package manager and frozen lockfile, with development dependencies installed during the build. Keep migration execution separate. [Vercel Node runtime](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
- All 17 migration SQL files match the approved Git baseline. Production database binding and restore rehearsal, production payment reconciliation, approved merchant VAT display/policy, and live tracking and indexing approvals remain release gates. None are satisfied by Git synchronization.

## Candidate scan and evidence

The inventory is **223 distinct paths** after adding this plan, with 79 modified, 38 deleted and 106 added. Git reports route moves as deletion and addition at this checkpoint. The pre-plan scan examined 165 text files and 19 WebP files among 222 changed paths. It found zero token signatures, private keys, credential-bearing URLs, long literal secrets or exact matches to protected values from four local environment files. The 28 fixture email matches used reserved domains. Two lockfile matches were dependency notices. The 19 WebPs had valid RIFF/WebP headers and no EXIF/XMP chunks. Preserve them as intended editorial and fictional preview assets. There are no candidate database exports, private environment files, logs or scratch/build artifacts. The scan is pattern- and equality-based, and requires a second scan on the final index and commit series.

The review-only progress history `DEPLOY-16B` through `DEPLOY-16C` was excluded from the prior push and must remain local. When preparing group 6, use the approved baseline copy of `docs/DEVELOPMENT_PROGRESS.md` from `b2c6c2d`, append a sanitized selection starting at `## DEPLOY-17A`, and include the final checkpoint entry. Review newly added lines separately for internal references and omit any sensitive local evidence. Stage only that reviewed projection without replacing the working copy. Existing content at the remote baseline lies outside this outgoing audit.

DEPLOY-20A evidence was reused. Of 214 non-documentation changes, 213 matched the validated snapshot (including expected removals). The snapshot intentionally excluded `.env.example`, which was inspected separately as placeholder configuration. Retained evidence is 202 regression tests, 93 focused checks, 12 unit tests, TypeScript, frozen lockfile and isolated production build. ESLint has 79 warnings. The last npm audit found zero critical/high/low findings and five moderate development-only findings, with zero production dependency findings. The confirmed content changes here are documentation. See [production findings and runbooks](DEPLOY-20A_PRODUCTION_READINESS.md).

## Commands and commit order after explicit approval

1. Verify the branch, empty index, baseline and candidate inventory again. Use only literal paths in the lists below. For each group, construct `$pathspecs` by prefixing every listed path with `:(literal)`, then run `git add -A -- @pathspecs`. For group 6 exclude `docs/DEVELOPMENT_PROGRESS.md` from this command. Stage the separately reviewed progress projection for that one path via a Git blob and explicit cache entry, preserving the working copy. Review mode, content and whitespace with `git diff --cached --stat` and `git diff --cached --check`, and rerun the redacting credential and artifact checks before each `git commit -m` using the headings below. Moved routes and their retired paths belong to the localization group. Shared files use their final reviewed bytes and are assigned once, so intermediate commits are review boundaries. The full series is the validated deployment candidate, and no intermediate commit should be deployed.
2. After committing the reviewed groups, audit every new commit and the cumulative diff from `b2c6c2d`. Confirm the staged progress projection excluded the private notes and that any remaining local difference is expected. Confirm migrations and the review-branch deployment guard are byte-consistent. Request separate approval for the **full** final commit SHA after current trigger verification. Re-read both remote tips and check ancestry with `git merge-base --is-ancestor b2c6c2d $approvedTip`.
3. Once approved, and only while the live review branch remains at the verified base, use `git push origin "${approvedTip}:refs/heads/deploy-06-infrastructure"`, with PowerShell variable `$approvedTip` containing the exact approved full SHA. This is a regular fast-forward push. Re-read the review ref, main and Vercel deployment inventory afterward. Stop if any target, content or trigger changes. No branch rebasing, pushing, staging or committing occurred in DEPLOY-20B.

## Exact path inventory

### 1. `feat: refine the storefront and shopping experience` (67 paths)

```text
public/images/categories/bakhoor-study.webp
public/images/categories/bakhoor.webp
public/images/categories/gift-sets.webp
public/images/categories/oud-attar.webp
public/images/categories/perfumes-study.webp
public/images/categories/perfumes.webp
public/images/editorial/fragrance-craft.webp
public/images/hero/hero-desktop.webp
public/images/products/al-noor-preview-detail.webp
public/images/products/al-noor-preview.webp
public/images/products/atlas-wood-preview.webp
public/images/products/bakhoor-maali-preview.webp
public/images/products/dahab-concentrate-preview.webp
public/images/products/green-scent-preview.webp
public/images/products/heritage-discovery-preview.webp
public/images/products/jasmine-veil-preview.webp
public/images/products/layali-amber-preview.webp
public/images/products/sadeem-oud-preview.webp
public/images/products/silk-musk-preview.webp
src/app/globals.css
src/components/CartItem.tsx
src/components/LegalPageLayout.tsx
src/components/checkout/CheckoutHeader.tsx
src/components/checkout/CheckoutProgress.tsx
src/components/checkout/CheckoutStep.tsx
src/components/checkout/CouponInput.tsx
src/components/checkout/EmptyCart.tsx
src/components/checkout/GiftCardCreator.tsx
src/components/checkout/OrderSummary.tsx
src/components/checkout/PaymentStep.tsx
src/components/checkout/PersonalInformationStep.tsx
src/components/checkout/ShippingInformationStep.tsx
src/components/checkout/StripePayment.tsx
src/components/home/PerfumeHome.module.css
src/components/home/PerfumeHome.tsx
src/components/layout/Footer.tsx
src/components/layout/FooterClient.tsx
src/components/layout/Header.tsx
src/components/product/ImageModal.tsx
src/components/product/ProductBreadcrumb.tsx
src/components/product/ProductCard.tsx
src/components/product/ProductDetail.tsx
src/components/product/ProductDetailWrapper.tsx
src/components/product/ProductImages.tsx
src/components/product/ProductInfo.tsx
src/components/product/ProductTabs.tsx
src/components/product/Tabs/CareTab.tsx
src/components/product/Tabs/DeliveryTab.tsx
src/components/product/Tabs/DescriptionTab.tsx
src/components/product/Tabs/ReviewForm.tsx
src/components/product/Tabs/ReviewsTab.tsx
src/components/ui/input.tsx
src/config/storefrontImages.ts
src/data/perfumePreview.ts
src/hooks/useCheckout.ts
src/hooks/useProducts.ts
src/lib/login-destination.ts
src/lib/product-experience.ts
src/lib/product-media.ts
src/lib/storefront-brand.ts
src/lib/storefrontImages.ts
src/modules/contentManagment/ManagmentResolvers.ts
src/modules/contentManagment/managmentTypeDefs.ts
src/modules/system/settingTypeDefs.ts
src/types/index.ts
tailwind.config.js
tests/unit/product-experience.test.mjs
```

### 2. `feat: add English and Arabic storefront localization` (80 paths)

```text
middleware.ts
scripts/verify-storefront-locale.mjs
src/app/(public)/[locale]/about/AboutClient.tsx
src/app/(public)/[locale]/about/page.tsx
src/app/(public)/[locale]/account/layout.tsx
src/app/(public)/[locale]/account/orders/page.tsx
src/app/(public)/[locale]/account/page.tsx
src/app/(public)/[locale]/account/settings/page.tsx
src/app/(public)/[locale]/auth/forgot-password/page.tsx
src/app/(public)/[locale]/auth/login/LogingPage.tsx
src/app/(public)/[locale]/auth/login/page.tsx
src/app/(public)/[locale]/auth/register/page.tsx
src/app/(public)/[locale]/auth/reset-password/page.tsx
src/app/(public)/[locale]/auth/verify-pending/page.tsx
src/app/(public)/[locale]/auth/verify/page.tsx
src/app/(public)/[locale]/cart/page.tsx
src/app/(public)/[locale]/checkout/page.tsx
src/app/(public)/[locale]/checkout/success/SuccessPage.tsx
src/app/(public)/[locale]/checkout/success/page.tsx
src/app/(public)/[locale]/contact/ContactClient.tsx
src/app/(public)/[locale]/contact/page.tsx
src/app/(public)/[locale]/cookies/page.tsx
src/app/(public)/[locale]/delivery/page.tsx
src/app/(public)/[locale]/layout.tsx
src/app/(public)/[locale]/loading.tsx
src/app/(public)/[locale]/not-found.tsx
src/app/(public)/[locale]/occasions/page.tsx
src/app/(public)/[locale]/page.tsx
src/app/(public)/[locale]/privacy/page.tsx
src/app/(public)/[locale]/products/ProductsClient.tsx
src/app/(public)/[locale]/products/[slug]/page.tsx
src/app/(public)/[locale]/products/[slug]/productsDetails.tsx
src/app/(public)/[locale]/products/loading.tsx
src/app/(public)/[locale]/products/page.tsx
src/app/(public)/[locale]/terms/page.tsx
src/app/(public)/[locale]/track-order/page.tsx
src/app/(public)/[locale]/wishlist/page.tsx
src/app/(public)/about/AboutClient.tsx
src/app/(public)/about/page.tsx
src/app/(public)/account/layout.tsx
src/app/(public)/account/orders/page.tsx
src/app/(public)/account/settings/page.tsx
src/app/(public)/auth/forgot-password/page.tsx
src/app/(public)/auth/login/LogingPage.tsx
src/app/(public)/auth/login/page.tsx
src/app/(public)/auth/register/page.tsx
src/app/(public)/auth/reset-password/page.tsx
src/app/(public)/auth/verify-pending/page.tsx
src/app/(public)/auth/verify/page.tsx
src/app/(public)/cart/page.tsx
src/app/(public)/checkout/page.tsx
src/app/(public)/checkout/success/SuccessPage.tsx
src/app/(public)/checkout/success/page.tsx
src/app/(public)/contact/ContactClient.tsx
src/app/(public)/contact/page.tsx
src/app/(public)/cookies/page.tsx
src/app/(public)/delivery/page.tsx
src/app/(public)/layout.tsx
src/app/(public)/occasions/page.tsx
src/app/(public)/page.tsx
src/app/(public)/privacy/page.tsx
src/app/(public)/products/ProductsClient.tsx
src/app/(public)/products/[slug]/page.tsx
src/app/(public)/products/[slug]/productsDetails.tsx
src/app/(public)/products/loading.tsx
src/app/(public)/products/page.tsx
src/app/(public)/terms/page.tsx
src/app/(public)/track-order/page.tsx
src/app/(public)/wishlist/page.tsx
src/app/layout.tsx
src/app/loading.tsx
src/app/not-found.tsx
src/components/layout/DocumentLayout.tsx
src/components/layout/LanguageSelector.tsx
src/components/layout/StorefrontStateHydration.tsx
src/i18n/client.tsx
src/i18n/locale.ts
src/i18n/messages.ts
src/i18n/server.ts
tests/security/storefront-locale.test.js
```

### 3. `feat: prepare technical SEO and AI discovery` (11 paths)

```text
src/app/(public)/[locale]/collections/[collection]/page.tsx
src/app/robots.ts
src/app/robots.txt
src/app/sitemap.ts
src/i18n/collections.ts
src/i18n/indexing.ts
src/i18n/seo.ts
src/i18n/structured-data.ts
src/lib/public-catalog.ts
src/modules/product/productUtils.ts
tests/security/storefront-seo.test.js
```

### 4. `feat: prepare analytics and marketing architecture` (34 paths)

```text
.env.example
src/app/(admin)/dashboard/orders/[id]/page.tsx
src/app/(admin)/dashboard/page.tsx
src/app/api/dashboard-report/route.ts
src/app/feeds/merchant/[filename]/route.ts
src/components/layout/AnalyticsPreferences.tsx
src/components/layout/AnalyticsView.tsx
src/lib/analytics/ads-plan.ts
src/lib/analytics/browser.ts
src/lib/analytics/events.ts
src/lib/analytics/purchase.ts
src/lib/discount-scope.ts
src/lib/marketing/links.ts
src/lib/marketing/reporting.ts
src/lib/marketing/retention.ts
src/lib/marketing/support.ts
src/lib/merchant/feed.ts
src/lib/merchant/release.ts
src/lib/transactional-email.ts
src/lib/webmaster-verification.ts
src/modules/dashboard/dasboardResolvers.ts
src/modules/dashboard/dashboard-typedefs.ts
src/modules/dashboard/oprations.ts
src/modules/order/operations.ts
src/modules/order/order-typedefs.ts
src/modules/order/orderResolvers.ts
src/store/cartStore.ts
src/store/wishlistStore.ts
tests/security/analytics.test.js
tests/security/checkout-concurrency.test.js
tests/security/checkout-reliability.test.js
tests/security/dashboard-report.test.js
tests/security/marketing-retention.test.js
tests/security/merchant-ads.test.js
```

### 5. `fix: harden production security and reliability` (22 paths)

```text
.nvmrc
next.config.mjs
package.json
pnpm-lock.yaml
src/app/(admin)/dashboard/customers/page.tsx
src/app/(admin)/dashboard/products/page.tsx
src/app/(admin)/dashboard/promotions/page.tsx
src/app/(admin)/dashboard/settings/admins/page.tsx
src/app/(admin)/dashboard/settings/page.tsx
src/app/(admin)/layout.tsx
src/app/api/graphql/route.ts
src/app/api/notification/route.ts
src/app/global-error.tsx
src/components/ui/FileUpload.tsx
src/lib/db.ts
src/lib/storefront-read.ts
src/middleware.ts
src/providers/QueryProvider.tsx
tests/security/database-binding.test.js
tests/security/notification-stream.test.js
tests/security/security-regression.test.js
tests/security/storefront-read.test.js
```

### 6. `docs: record sanitized validation and release runbooks` (9 paths)

```text
docs/DEPLOY-18B_PRODUCT_SEO_SCHEMA_PROPOSAL.md
docs/DEPLOY-18B_SEO.md
docs/DEPLOY-18C_AI_SEARCH.md
docs/DEPLOY-19A_ANALYTICS.md
docs/DEPLOY-19B_MERCHANT_ADS.md
docs/DEPLOY-19C_MARKETING_AUTOMATION.md
docs/DEPLOY-20A_PRODUCTION_READINESS.md
docs/DEPLOY-20B_SYNC_PLAN.md
docs/DEVELOPMENT_PROGRESS.md
```

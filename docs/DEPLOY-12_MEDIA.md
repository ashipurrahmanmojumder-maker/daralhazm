# DEPLOY-12 Development media

## Existing integration

The inherited integration used the Cloudinary REST API from the browser with an unsigned public preset. There was no Cloudinary SDK and no working provider deletion endpoint. The deletion helper always declined the operation. The uploader could automatically switch to mock URLs, and its configuration check uploaded a real test asset. Product image removal removes an association. It never deletes the Cloudinary file.

Products have related `CloudinaryImage` rows containing a URL and public ID. The gallery already supports multiple images, drag ordering and selection of a featured index. The relation has no saved position, so Prisma does not guarantee the UI order after reload. The featured index can then point to a different image. There is no per-image alternative text column. Storefront product and category images use existing names as alternative text. The category table has `imageUrl`. Subcategories have no image field. The homepage content model has collection text, with no dedicated collection media record. Hero and promotion managers already accept image URLs. The current perfume landing page uses its existing static art direction, so publishing an inherited hero slide does not replace that page's banner.

## Local upload path

- Products, categories, content, hero slides, promotions and store branding use `POST /api/admin/media`. It checks CSRF, the current session, verified administrator status and rate limiting before accepting media. The existing Neon connection protections and catalog authorization are reused.
- The server bounds the multipart body and limits each file to 4 MiB. It checks JPEG, PNG and WebP MIME types against file headers, then Cloudinary validates and decodes the upload using the signed format allowlist. SVG, video and external URL uploads are excluded.
- The server is pinned to the verified development cloud `jirrofai`. It assigns `daralhazm/development/<purpose>/<uuid>` and signs a non-overwriting image upload. The browser supplies a fixed allowed purpose. It cannot select a cloud, an arbitrary folder or an existing public ID. Cloudinary's account key and secret stay on the server. The browser receives only the assigned ID and versioned HTTPS URL.
- Uploads are disabled by default and restricted to local development. Provider deletion is unavailable. This prevents a stale form or a forged public ID from modifying inherited assets. Existing catalog links can still show previously stored media.
- Next Image serves responsive variants and negotiates AVIF or WebP where supported. The Cloudinary loader and upload previews use `f_auto,q_auto` and bounded widths for Cloudinary delivery. Product thumbnails now request an 80 px source size and load lazily. The featured image retains its priority. [Cloudinary image optimization](https://cloudinary.com/documentation/image_optimization)

## Free account setup

1. Create or select a dedicated DAR AL-HAZM development Cloudinary account on the **Free** plan. Confirm the plan in the console and review its credit usage before testing. A free account has one product environment. Use a separate account for development isolation and keep the MiskBlooming account out of this configuration. [Cloudinary pricing](https://cloudinary.com/pricing)
2. In the Cloudinary Console, select that product environment. Copy its cloud name from the dashboard. Open **Settings → API Keys** and obtain an active key and secret for the same environment. A signed or unsigned upload preset is unnecessary for this application. [Cloudinary credential locations](https://cloudinary.com/documentation/developer_onboarding_faq_find_credentials)
3. Save the three values privately in the repository's Git-ignored `.env.local` using the names below. Restart local Next.js after editing the file. Keep the upload switch false until a specific development upload is approved.

```dotenv
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
CLOUDINARY_DEVELOPMENT_UPLOADS=false
```

4. At the approved smoke test, set `CLOUDINARY_DEVELOPMENT_UPLOADS=true` locally, restart, sign in as an administrator and upload one approved JPEG, PNG or WebP. Verify that the public ID is inside the development namespace and that the versioned preview appears. Return the switch to false when finished. Asset deletion requires its own approval. [Cloudinary signature protocol](https://cloudinary.com/documentation/authentication_signatures)

## Next approval checkpoint

The current database schema can store gallery associations but needs a reviewed migration for persistent position, localized alternative text, and stable featured selection. Add nullable localized alt fields with contextual fallback, a position column and deterministic relation ordering. Backfill from recoverable metadata or review existing records where order cannot be reconstructed, then add the position constraint. Add a stable featured media reference after backfilling and validating legacy featured indexes. Wire independently managed collection media and the active homepage banner placement into the current storefront. Review SEO and performance after bilingual text and actual imagery are available.

Before enabling provider deletion, persist the Cloudinary immutable asset identifier, namespace and application ownership in a media registry. Require an administrator, CSRF protection, a registry lookup for the configured cloud, and a fresh reference check across product, category, content and banner records. Reject legacy, foreign and referenced assets. Make removal and provider cleanup separate steps so partial failures are recoverable. Validate attribute editing, reordering after reload, and the eventual deletion path with fixtures before touching live assets.

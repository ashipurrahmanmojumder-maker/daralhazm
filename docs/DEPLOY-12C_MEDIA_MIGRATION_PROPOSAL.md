# DEPLOY-12C Media migration proposal

The current schema supports an image URL and public ID per product association, a featured array index, category and promotion URLs, and desktop hero records. The product relation has no persisted order, stable featured reference or localized image description. The active perfume homepage uses static image placements, so saving an inherited hero record does not change it. Keep the current storefront layout and static artwork as the fallback for each placement.

| Placement | Existing data | Proposed continuation |
| --- | --- | --- |
| Product and gift set gallery | Product, CloudinaryImage and the existing gift set catalog taxonomy | Reuse the same gallery editor and fields for both. |
| Homepage hero and mobile hero | HeroSlide.imageUrl, published, order and legacy HomePageContent.heroSlides JSON | Add desktop and mobile media references. Render approved active placements in PerfumeHome through a responsive picture with stable aspect ratios. Prioritize the first visible hero. |
| Category | Category.imageUrl and the current manager | Preserve the URL fallback and add a verified asset reference when an administrator replaces it. |
| Collection | Collection contains heading and description | Add a stable collection key or reuse a verified existing key and give each collection its own media reference. |
| Promotional banner | Promotion.imageUrl and the current manager | Preserve schedules and visibility. Add a media reference without changing promotion rules. |
| Brand story | AboutPageContent.storyImage and the existing theme editor | Reuse the manager and wire the chosen image into the existing homepage story placement with the current artwork as fallback. |

## Proposed additive changes

| Model | Fields and constraints |
| --- | --- |
| CloudinaryImage | Add nullable position and MediaAsset FK. Add nullable altEn and altAr for descriptions specific to a product use. After review, make position required for product-linked rows, enforce a nonnegative position and unique productId plus position. Read by position, then id. |
| Product | Add nullable featuredGalleryImageId referencing an image in the same product. Enforce membership with a composite key or an equivalent transaction check. Preserve featuredImage until both readers and writers use the stable reference and legacy records are reviewed. |
| MediaAsset | Add provider asset ID, cloud, public ID, version, type, delivery URL, dimensions, byte count, SHA-256 file digest, lifecycle status, uploader and timestamps. Enforce unique cloud plus provider asset ID and cloud plus public ID. Store optional asset-level altEn and altAr as reusable defaults. Scope managed objects to the approved project and environment. Never treat a matching URL prefix alone as ownership. |
| HeroSlide, Category, Collection, Promotion, AboutPageContent, ContactPageContent, StoreSettings | Add optional MediaAsset foreign keys for explicit placements. Start with the existing URL columns as fallbacks. Add a separate mobile reference for the hero. Prefer explicit foreign keys to unchecked JSON when a model owns a single image. |

Create the columns and registry first. Backfill in bounded batches and retain legacy references and caches while comparing readers. The database never recorded the original order, so UUID order and the legacy featured index cannot reconstruct the intended gallery. Record explicit review decisions before setting position or featured IDs on ambiguous galleries. Use a deterministic temporary read order only after preserving the existing featured image through review. Change cache keys when switching readers. Rehearse FK locking, concurrent reorder, rollback and legacy fallback on a separately approved isolated development database.

The [exact additive SQL for review](./DEPLOY-12D_media_migration.review.sql) sits outside Prisma's deploy directory. It adds `MediaAssetStatus`, `MediaAsset`, gallery metadata, the stable featured reference and indexed placement references. The first stage leaves the new references and gallery metadata nullable, with no data backfill. Original gallery and URL fields remain readable. A separate, later backfill and enforcement step requires agreed source-of-truth decisions.

In Prisma, map the registry's version to `BigInt`, the lifecycle to `MediaAssetStatus`, and the optional bilingual fields to `String? @db.VarChar(300)`. Map the registry and placement foreign keys to the explicit SQL relations and add the opposite relation fields. The stable featured reference is a composite relation from `Product(id, featuredGalleryImageId)` to `CloudinaryImage(productId, id)`, which rejects a featured image from another product. PostgreSQL's check constraints and deferrable constraints require hand-authored SQL and migration drift review. A gallery reorder writer must defer the position constraint inside its transaction. Clearing a featured reference before deleting its gallery row prevents deferred FK failure. Keep the existing legacy index in sync during the compatibility phase.

The development scope check deliberately permits only the approved cloud and project namespace. Its migration must not be promoted to another environment without separate scope review. Foreign key DDL acquires table locks even though the fields start nullable. The review SQL uses a five-second lock timeout and a transaction so contention can abort cleanly. Rehearse against a disposable branch, verify schema and reference checks, and prefer a forward correction if application data has already been written into the new columns.

## Ownership and removal

Record the provider's immutable asset ID at upload time and verify cloud, version and namespace. Preserve the provider's no-overwrite behavior. Durable duplicate detection can use the file digest within the authorized project and purpose while allowing multiple placements to share a single managed asset. Match by registry ID and canonical public ID, including versioned and transformed URL variants.

The reference audit must cover current and future product gallery and featured references, category and collection images, hero and promotion URLs, story and contact imagery, and store branding. It must also inspect inherited JSON and rich text that can contain image URLs, including HomePageContent hero and testimonial data, AboutPageContent team and values, ContactPageContent content, and catalog or settings rich text. Validate legacy URL extraction against actual data before treating a negative scan as proof. Unknown or external references require human review.

Require a verified administrator and CSRF for retirement. Under database serialization, lock the registry row, verify ownership and reject retirement while any placement remains. Every writer that attaches an asset must reject retired assets under the same lock. Queue provider deletion only after the retirement transaction commits and repeat the reference and ownership checks at dispatch. Keep failure state for retries and treat already absent provider assets idempotently. Provider deletion remains unavailable until the registry, reference checks and deletion approval are in place.

## Approval checkpoint

Review the exact migration SQL and authorize an isolated rehearsal before placing it in Prisma's deploy directory. Approve backfill and any live upload or deletion separately.

# Product SEO schema proposal

Pending separate approval. The current SEO implementation uses the existing Product and media schema.

| Proposed change | Purpose and release behavior |
| --- | --- |
| Nullable `Product.seoTitleAr` and `Product.seoDescriptionAr` | Let administrators author Arabic metadata independently. Apply the same validation and length guidance as English. |
| Nullable `Product.shortDescriptionAr` and `Product.descriptionAr` | Store reviewed Arabic product copy. Keep approved names and legal wording unchanged unless the brand supplies replacements. |
| Nullable `Product.arabicContentApprovedAt` | Keep Arabic details excluded until copy is complete and reviewed. Clear approval when relevant content changes. Emit reciprocal alternates only when both language routes are eligible. |
| `Product.excludeFromSearchEn` and `Product.excludeFromSearchAr`, default false | Allow per-language exclusions. These flags never override draft status, absent translation approval or the global indexing gate. |
| Optional relation from Product to the product-owned gallery image for social sharing | Reuse the registered media asset and same-product ownership rule. Fall back to the stored featured image and then the first gallery image. Preserve reference checks and use a nullable foreign key. |
| Optional former-slug model with a unique old slug and Product foreign key | Add only if post-launch slug edits are needed. Prevent collisions with active slugs and redirect directly to the current canonical slug, including the correct locale when eligible. |

Use an additive migration with no automatic translation backfill. Review data preservation and any foreign-key/index locks in isolated rehearsal. Check existing image ownership and reference constraints before adding a social image relation. Add authorized administrator controls, validate each locale independently, and test cache invalidation and reciprocal alternates before publication. No SQL has been prepared or applied for this proposal.

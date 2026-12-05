# Storefront image assets

The storefront does not currently have approved fragrance campaign photography. It continues to show clearly labelled local SVG illustrations until approved WebP files are added. No third-party or brand photography has been downloaded.

## Required image files

| Exact filename | Dimensions | Purpose |
| --- | ---: | --- |
| `public/images/hero/hero-desktop.webp` | 1920 × 1080 | Desktop split-hero campaign still life, with the bottle toward the right and negative space for editorial balance |
| `public/images/hero/hero-mobile.webp` | 1080 × 1440 | Portrait crop of the hero campaign, with the bottle fully visible and composed for a narrow screen |
| `public/images/products/al-noor-preview.webp` | 1200 × 1500 | Fictional Al Noor product-card preview |
| `public/images/products/sadeem-oud-preview.webp` | 1200 × 1500 | Fictional Sadeem Oud product-card preview |
| `public/images/products/silk-musk-preview.webp` | 1200 × 1500 | Fictional Silk Musk product-card preview |
| `public/images/products/layali-amber-preview.webp` | 1200 × 1500 | Fictional Layali Amber product-card preview |
| `public/images/products/atlas-wood-preview.webp` | 1200 × 1500 | Fictional Atlas Wood product-card preview |
| `public/images/products/jasmine-veil-preview.webp` | 1200 × 1500 | Fictional Jasmine Veil product-card preview |
| `public/images/products/dahab-concentrate-preview.webp` | 1200 × 1500 | Fictional Dahab Concentrate product-card preview |
| `public/images/products/green-scent-preview.webp` | 1200 × 1500 | Fictional Green Scent product-card preview |
| `public/images/products/bakhoor-maali-preview.webp` | 1200 × 1500 | Fictional Bakhoor Ma'aali product-card preview |
| `public/images/products/heritage-discovery-preview.webp` | 1200 × 1500 | Fictional Heritage Discovery Set product-card preview |
| `public/images/categories/perfumes.webp` | 800 × 1000 | Perfume category still life |
| `public/images/categories/oud-attar.webp` | 800 × 1000 | Oud and attar category still life |
| `public/images/categories/bakhoor.webp` | 800 × 1000 | Bakhoor category still life |
| `public/images/categories/gift-sets.webp` | 800 × 1000 | Luxury gift-set category still life |
| `public/images/collections/signature-collection.webp` | 1600 × 1200 | Signature collection editorial campaign |
| `public/images/editorial/fragrance-craft.webp` | 1600 × 1200 | Atmospheric fragrance-craft still life; avoid implying unverified company history |

Product image filenames follow `public/images/products/<product-slug>.webp`, using the product's exact slug. The ten named examples above match the development fixtures.

## Configuration and fallback behavior

Image dimensions, target paths, purposes and SVG fallbacks are centralized in `src/config/storefrontImages.ts`. The server-side resolver in `src/lib/storefrontImages.ts` checks whether the configured local file exists. If it does, the existing Next.js image pipeline uses it; otherwise, the current local SVG illustration remains visible. Adding an approved image with the exact path above does not require changing page components. Preview product image slots use their product slug.

The hero uses Next.js `getImageProps` within a responsive `<picture>` so mobile and desktop can use different compositions. Other storefront images use `next/image`. Next.js is configured to optimize WebP and AVIF responses.

Only add assets that DAR AL-HAZM has permission to use. Do not remove temporary image labels until approved photography is in place.

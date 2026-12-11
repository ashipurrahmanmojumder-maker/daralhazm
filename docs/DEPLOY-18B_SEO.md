# DEPLOY-18B · Bilingual Google SEO

## Audit and implementation

| Surface | Before | After |
| --- | --- | --- |
| Indexing | Production build mode alone could publish sitemap entries and indexable metadata. Static robots rules did not express this policy. | Release defaults to closed. The sitemap is empty, robots.txt omits its sitemap directive, and middleware sends `X-Robots-Tag: noindex, nofollow`. A future release requires explicit approval, `SEO_INDEXING_ENABLED=true`, a Vercel Production runtime and a valid HTTPS storefront origin. |
| Pages and locale | Locale HTML was server-rendered. Repeated descriptions and query-driven collection links gave search engines little content differentiation. | Localized titles and descriptions, clean self-canonicals, reciprocal en-AE/ar-AE and English x-default on eligible pairs. Editorial and legal Arabic pages and Arabic product details remain excluded pending approved copy. Four browseable collection routes link to the existing filtered catalog. |
| Catalog and products | Published product details and catalog cards depended on client data, and missing product details could return HTTP 200. | Initial public-only catalog and detail data is selected server-side; the storefront keeps client data refresh and checkout keeps server-side validations. A pre-stream route check returns HTTP 404 for missing products and invalid collections. |
| Duplicates | English prefix used a temporary redirect; search, filters and sorting inherited listing metadata. | English prefix returns 308. Catalog filter/search/sort/page parameters receive noindex with the clean listing canonical and without hreflang. Tracking parameters alone retain clean URL metadata and normal route eligibility. |
| Sitemap | Static routes and active products were enumerated when a production build ran. | The gated sitemap includes clean public routes, nonempty curated collections, approved paired translations and active, non-preview product URLs. Cart, checkout, private tracking, account, auth, dashboard, search, filters, draft products and preview products are excluded. |
| Structured data | English product markup used price and stock in a page-specific script. | Shared JSON-LD emits Organization and WebSite on the homepage, and BreadcrumbList plus eligible Product and AED Offer on English published product pages. Markup is gated and uses a safe serializer. A ProductGroup would require real distinct variants and offer data. No shipping, return, ratings, GTINs or merchant profile fields were inferred. |
| Performance | The public layout and footer queried overlapping brand settings. The document hinted connections to Google Fonts even though Next self-hosts the files. | React shares the brand read within the request, without a shared locale cache. Removed unused font connections. Kept hero priority and reserved media space, aligned the desktop hero image sizes with the grid, and kept below-fold media lazy. |

The public listing still refines the full supported catalog on the client. The initial listing and curated landing grids are bounded to 24 items. When the catalog grows beyond those bounds, plan server-side pagination with crawlable links and unique page canonicals. Add sitemap partitioning before approaching the XML sitemap limits. The existing locale routing, authentication, GraphQL, checkout, webhook and Node WebSocket configuration continue to serve their existing endpoints.

### Crawling and indexing

Robots.txt governs crawl access. The noindex header and HTML directive govern search eligibility. Public HTML remains crawlable so a crawler can read noindex when it has access. Authentication and authorization continue to protect private data. For a future launch, canonicalize only equivalent pages, add approved locale alternates reciprocally, and keep crawlable product links on clean URLs. [Google noindex guidance](https://developers.google.com/search/docs/crawling-indexing/block-indexing) · [Localized versions](https://developers.google.com/search/docs/specialty/international/localized-versions) · [E-commerce URLs](https://developers.google.com/search/docs/specialty/ecommerce/designing-a-url-structure-for-ecommerce-sites) · [Faceted navigation](https://developers.google.com/search/docs/crawling-indexing/crawling-managing-faceted-navigation)

### UAE keyword-to-page map

These are proposed search intents and editorial targets. Query volume and rankings have not been measured.

| Market intent | English target | Arabic target | Canonical route pair |
| --- | --- | --- | --- |
| Brand and Arabian perfumery | DAR AL-HAZM perfume, Arabian perfumes UAE | دار الحزم للعطور، عطور عربية في الإمارات | `/`, `/ar` |
| Browse all fragrances | fragrance collection UAE | مجموعة عطور في الإمارات | `/products`, `/ar/products` |
| Shop perfume | perfumes UAE, Arabian perfume collection | عطور في الإمارات، مجموعة العطور العربية | `/collections/perfumes`, `/ar/collections/perfumes` |
| Oud and traditional oils | oud perfume UAE, attar perfume oils | عطور العود، زيوت عطرية في الإمارات | `/collections/oud-attar`, `/ar/collections/oud-attar` |
| Home fragrance | bakhoor UAE, Arabian incense | بخور في الإمارات، بخور عربي | `/collections/bakhoor`, `/ar/collections/bakhoor` |
| Fragrance gifts | luxury perfume gift sets UAE | مجموعات هدايا عطور فاخرة | `/collections/gift-sets`, `/ar/collections/gift-sets` |
| Specific product | Approved product name plus verified concentration or size | Approved product name and approved Arabic attributes | `/products/{slug}`, Arabic reserved pending approval |
| Brand/editorial | DAR AL-HAZM story | قصة دار الحزم للعطور | `/about`, Arabic reserved pending approval |

### Local performance measurements

Chrome at 390 × 844 px, three navigations per locale per run, local Next.js development server. These measurements include local server and cache variability.

| Locale | Median LCP before → after | Median TTFB before → after | Highest CLS before → after |
| --- | --- | --- | --- |
| English | 1.132 s → 1.096 s | 0.956 s → 0.776 s | 0.0003 → 0.0003 |
| Arabic | 1.036 s → 1.196 s | 0.816 s → 0.741 s | 0.0001 → 0.0002 |

The responsive mobile hero selected a 390 px image, about 13.6 kB encoded when fetched. An earlier development run observed one Arabic CLS spike of 0.145 and slower LCP samples. The final run did not reproduce the spike. Next build reports 139 kB first-load JS on the homepage, 180 kB on the listing, 252 kB on product details, and 138 kB on the new collection route. Baseline build figures for the first three routes were the same at this precision. Interaction readiness was checked through the browsing routes and existing regression suite. INP and field Core Web Vitals remain unmeasured.

### Administrator controls and additive schema proposal

The current product editor supplies SEO title and description, URL slug, product gallery/featured image, and English and Arabic alternative text. English product metadata consumes the existing SEO fields, with visible name and short description as fallbacks. Open Graph uses gallery images in stored order. Draft and archived publication statuses exclude products. The global indexing approval remains an environment-level decision.

The separate [Product SEO schema proposal](DEPLOY-18B_PRODUCT_SEO_SCHEMA_PROPOSAL.md) covers approved Arabic copy and metadata, a product-specific social image, locale indexing exclusions and former slugs.

### Launch checklist

- Approve the final HTTPS origin and inspect production and preview headers without lifting the indexing gate.
- Confirm licensed photography, published products, stock and prices, Arabic product and policy copy, brand identity and approved merchant shipping/return details.
- Verify canonical URLs, reciprocal alternates, redirects, HTTP 404s, XML eligibility and private-route authorization in the approved environment.
- Validate structured data for a genuine purchasable product. Add Merchant shipping/returns and ProductGroup only when records support the data. [Merchant listing](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing) · [Product variants](https://developers.google.com/search/docs/appearance/structured-data/product-variants)
- Establish a production-like lab baseline and then collect consent-appropriate field data. Google targets good LCP of 2.5 s or less, INP of 200 ms or less, and CLS of 0.1 or less at the 75th percentile. [Core Web Vitals](https://web.dev/articles/vitals)
- Obtain separate approval to enable indexing, publish, or submit anything to Search Console or Merchant Center.

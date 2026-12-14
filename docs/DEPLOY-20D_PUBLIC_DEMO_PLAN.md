# DEPLOY-20D — Public bilingual demonstration plan

## Proposed editorial inventory

The release demonstrates the storefront and teaches visitors how to explore Arabian fragrance. Every published statement, translation and image must be approved by the owner. Until approval, keep content in local review and keep the public host and persistent records uncreated.

| Page | English intent | Arabic editorial heading | Required evidence and links |
| --- | --- | --- | --- |
| Home and About | Meet DAR AL-HAZM PERFUME and understand the scope of the demonstration | دار الحزم للعطور · عرض تعريفي | Owner-approved name, logo, short brand introduction and demo disclosure. Link to the guide hub and approved categories. |
| Perfumes and gifts | Browse genuine collection descriptions and learn how to explore scent profiles | العطور ومجموعات الهدايا | Approved category names, description and editorial photography. Link to a product only after the owner approves its record. |
| Oud and attar | Explain the distinction between an oud material, an oud accord and perfume oil in plain language | العود والزيوت العطرية | Review terminology and sources. Link to fragrance notes and approved collection pages. |
| Bakhoor | Explain bakhoor as home fragrance and introduce the vocabulary around incense | البخور وتعطير المكان | Review local terminology and safety wording. Link to the bakhoor collection and FAQ. |
| Fragrance guide | Explain top, heart and base notes and how they describe a fragrance's development | دليل النوتات العطرية | Original dated copy with sources and editorial reviewer. Link to relevant categories and the FAQ. |
| FAQ | Answer what the demo includes, where to start and how to interpret fragrance notes | أسئلة شائعة عن تجربة العطور | Short factual answers visible on the page. State clearly that checkout is unavailable and link to the relevant guide. |

For each approved product, collect the official name, verified size and concentration, approved English and Arabic descriptions, documented notes and characteristics, and owner-approved photography. Record who approved each fact. Omit unknown notes, commercial prices, availability, ratings, award claims and product identifiers. Provide locale-appropriate alt text for informative images, empty alt for decorative images, responsive image sizes and compressed delivery. Keep each language page useful in its own right.

## Separate deployment

Use an independently scoped, read-only demo build with a stable owner-approved HTTPS origin and a provider-confirmed patched runtime. Use approved static content where practical. Keep the protected application Preview, databases, customer data and credentials separate. Remove commerce and account entry points from public navigation and make checkout and transactional write endpoints unavailable server-side. Require authentication or omit private and administrative routes, and include no payment or email credentials. Verify hosting terms and included capacity for the non-commercial scope. Keep access and indexing restricted until the owner approves public release.

## Search and structured data gates

- Validate each approved public 200 page for server-rendered language and direction, unique title and description, a clean self-canonical, reciprocal en-AE and ar-AE alternates where both texts are approved, and intentional x-default. Exclude drafts, empty collections, tracking URLs, filter duplicates, authentication, cart and private routes from the sitemap. Verify real 404s and redirect chains.
- Use the verified brand identity for Organization and WebSite markup, and BreadcrumbList where visible navigation supports it. Use accurate Article markup for eligible guides. Keep Product and Offer markup out of the read-only demo when qualifying commercial facts are unavailable. Validate the HTML and structured data, and check product rich-result eligibility separately from schema validity. [Google structured data guidance](https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data)
- Improve discovery with useful internal links from home to the guide, FAQ and relevant collections. Align content with informational search intent and use genuine first-party descriptions and imagery. Keep crawler policy separate from indexability. Google AI search eligibility follows ordinary Search indexing and snippet rules. Let Bingbot crawl approved public URLs. Explicitly review OAI-SearchBot access for search discovery and make a separate decision about GPTBot and other training crawlers. [Google AI Search guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) · [Bing Webmaster Guidelines](https://www.bing.com/webmasters/help/bing-webmaster-guidelines-30fba23a) · [OpenAI crawler guidance](https://developers.openai.com/api/docs/bots)

## Measurement after separate public approval

1. Verify domain ownership in Google Search Console and Bing Webmaster Tools, submit the approved sitemap and use URL Inspection for representative English and Arabic pages. Track discovered versus indexed URLs, canonicals and exclusions by locale. Keep IndexNow, Search Console submissions and public crawler changes inactive until approval.
2. Run Rich Results Test and PageSpeed Insights on the approved URLs. Record mobile and desktop lab results separately from field data and repeat the same conditions after changes. Record missing field data explicitly.
3. Prepare independent demo GA4 and GTM properties only if separately approved. Keep tags off until consent and data minimization are tested. Measure public navigation and editorial engagement, with no financial events, personal identifiers, advertising or campaign expenditure.
4. Record English and Arabic query clusters for brand, collection and education. Log date, market, language, platform and public URL for each query. Track Search Console and Bing impressions, clicks and indexing over time. For observed AI answers, capture the cited URL, answer context and factual accuracy using the same prompt set and cadence. Record skipped or unobserved results explicitly and avoid presenting visibility as guaranteed or caused by a single change.

**Required owner approvals:** the exact content and media manifest, any persistent demo records, approved hosting and domain, public access and indexing, and optional analytics activation.


## Bilingual copy for owner review

**Demonstration notice**

- EN: Explore the Dar Al-Hazm Perfume storefront and discover the language of Arabian fragrance. This is a demonstration. Orders and payments are unavailable.
- AR: اكتشف واجهة متجر دار الحزم للعطور وتعرّف إلى عالم العطور العربية. هذا الموقع للعرض والتجربة. الطلبات والمدفوعات غير متاحة.

**How to read a fragrance pyramid**

- EN: Top notes describe the first impression. Heart notes describe the character that emerges as the fragrance develops. Base notes describe the impression that lingers. Try a fragrance on a blotter and revisit it over time to see how your impressions change.
- AR: تصف النوتات الافتتاحية الانطباع الأول. وتعبّر نوتات القلب عن طابع العطر مع تطوّره، فيما تصف نوتات القاعدة الأثر الذي يدوم. جرّب العطر على ورقة اختبار عطرية، ثم عُد إليها بعد فترة لتلاحظ كيف يتغيّر انطباعك.

**FAQ**

| Question | English answer | الإجابة بالعربية |
| --- | --- | --- |
| Can I place an order? / هل يمكنني تقديم طلب؟ | The demonstration is for browsing. Ordering and payment are unavailable. | هذا العرض مخصّص للتصفّح. الطلب والدفع غير متاحين. |
| Where should I start? / من أين أبدأ؟ | Start with the fragrance families, then explore the guide to top, heart and base notes. | ابدأ بالعائلات العطرية، ثم اطّلع على دليل النوتات الافتتاحية ونوتات القلب والقاعدة. |

Place the notice on both homepages and repeat it on approved detail pages. Link the guide from both homepages and the FAQ. Review the guide with the owner before adding product-specific notes. Keep the demo outside the sitemap while its public origin, page approval and indexability remain pending.

## Owner review and webmaster setup

Approve each English and Arabic copy pair, the final page slug and any informative photography with its alt text. Confirm that the demo disclosure remains visible on landing and detail pages. Omit product details, prices or availability until there is approved source material. Confirm the visible text and the structured data agree. A read-only demonstration can use Organization, WebSite and visible BreadcrumbList where appropriate. Use Article only if the guide has genuine editorial attribution and publication information. Commercial Product and Offer markup remain excluded.

1. Choose the final demonstration HTTPS origin. Verify that English and Arabic return 200 with self-referencing canonicals and reciprocal en-AE, ar-AE and x-default links. Test links from the homepage to the guide and FAQ, from the FAQ to the guide, and back to their corresponding language versions. Inspect rendered HTML and test the sitemap for clean approved URLs only. Validate the HTML with Schema Markup Validator and eligible features with Rich Results Test.
2. Keep the existing protected Preview out of search. Once the separate demo is approved, let Googlebot and Bingbot crawl approved public pages. Decide OAI-SearchBot access for search discovery and review training-crawler controls separately. Verify that sensitive routes remain protected independently of robots.txt. For Google Search AI visibility, review the site-level generative AI controls separately from Google-Extended. [Google generative AI controls](https://developers.google.com/search/docs/fundamentals/gen-ai-controls)
3. In Google Search Console, add the exact HTTPS URL-prefix property for a shared hosting origin, or add a Domain property and install the generated DNS record for a domain you control. After release approval, submit the demo sitemap and inspect the English homepage, Arabic homepage and both guide pages. Compare discovered and selected canonicals, indexing and exclusions. [Ownership verification](https://support.google.com/webmasters/answer/9008080) · [URL Inspection](https://support.google.com/webmasters/answer/12482179)
4. In Bing Webmaster Tools, import only the verified demo property from Search Console or verify it directly. Inspect the demo URLs and check the imported sitemap before submitting a duplicate. Keep IndexNow inactive. [Bing verification](https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b) · [Bing sitemap reporting](https://www2.bing.com/webmasters/help/sitemaps-3b5cf6ed)
5. After separate analytics approval, create a dedicated GA4 web stream and GTM web container for the demo. Use one GA4 dispatch path through GTM. Keep marketing and ads storage denied, block Google tags until analytics consent, and use Tag Assistant and DebugView to check one event per eligible action. Repeat in both locales before and after withdrawing consent. Verify zero transmissions in denied sessions and keep query parameters, customer identifiers and financial events out of the demo stream. Do not publish the container until reviewed. [GA4 events in Tag Manager](https://support.google.com/tagmanager/answer/13034206) · [Consent modes](https://support.google.com/analytics/answer/10000067)
6. Record weekly discovery, indexing and citations by exact query, language, date, market, surface and URL. Record zero or unobserved results alongside any citations. Reserve Core Web Vitals field reporting for eligible data and label Lighthouse separately.

## Portable hosting review

The current Dockerfile pins Node.js 24.24.0 in both stages and excludes local environment files, logs and scratch artifacts from the build context. It is a portability starting point. The runner invokes pnpm even though the Dockerfile installs pnpm only in the builder. Before any container release, correct the runner command to invoke the installed Next.js entry point via Node, or install the exact packageManager pnpm version in the runner. Pin the build-stage pnpm version too. Build and run under an unprivileged user with writable Next cache paths. Verify native Argon2 on the target Alpine architecture, the production image startup, catalog readiness, TLS trust, auth, and graceful shutdown. Review image digests and scan the runnable image after building. Inject isolated secrets at runtime and keep deployment and database migrations separate. There is no Docker CLI on the QA machine, so container startup has yet to be tested.

## Search visibility measurement worksheet

Use the same search market, language, device group and reporting window for each comparison. Set the demo release date as day zero. Record a pre-release state of protected and excluded. The pre-release state has no public search visibility baseline.

| Window | Surface | Record |
| --- | --- | --- |
| Release day, after approval | URL Inspection and Bing URL inspection | Per-language HTTP status, declared and selected canonical, crawl permission, indexing state, last crawl, sitemap discovery and live test result |
| Days 7, 14 and 28 | Search Console and Bing Webmaster Tools | UAE impressions, clicks, indexed page counts and query groups for brand, collection and educational intent, segmented by EN and AR canonical URLs |
| Days 7, 14 and 28 | Google and Bing search, eligible AI answer surfaces | Search language, exact query, date, device, observed result or citation URL, and factual match against the approved source page |

Use sample educational prompts such as “what are top, heart and base notes?” and “ما الفرق بين النوتات الافتتاحية ونوتات القلب والقاعدة؟”. Keep brand-name queries separate from unbranded queries. Record unavailable surfaces and no-citation results. Check collection and product facts against the approved content manifest before interpreting any result. Use GA4 and GTM only after separate consent and activation approval. Search evaluation remains pending until the owner approves a public HTTPS demo.

### Container candidate follow-up

The local release candidate now starts Next.js directly with Node, pins build pnpm to 10.14.0, copies the Next configuration into the runner, and runs as the image's unprivileged node user. The Next build directory is owned by that user so the image cache can write. The container build, native Alpine dependencies and network startup still require an authorized Docker host.

For a future authorized Docker host, build the reviewed checkout with `docker build -t daralhazm-preview:local .`. Start a read-only smoke test with `docker run --rm --env-file <private-isolated-env-file> -p 127.0.0.1:3506:3000 daralhazm-preview:local`. Use verified isolated credentials, leave write features disabled, and confirm the version with `docker run --rm --entrypoint node daralhazm-preview:local --version`. Check English and Arabic pages, the catalog readiness endpoint, a protected dashboard redirect, noindex, and clean startup logs. Keep secrets out of the build context and run migrations separately.

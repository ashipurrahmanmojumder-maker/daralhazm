# DEPLOY-19A · Analytics and webmaster integration

DAR AL-HAZM PERFUME · 11 December 2026, UAE

## Audit and implementation

The storefront had no GA4 tag, GTM container, data layer or webmaster verification metadata. This checkpoint adds a consent-gated, typed event bridge and optional verification metadata. The application contains no provider script loader, Google Tag Manager container snippet, marketing pixels, Measurement Protocol sender or live external submission. Setting IDs alone does not load a provider. The existing SEO release gate and IndexNow posture are independent.

| Storefront activity | GA4 event | Measurement rule |
| --- | --- | --- |
| Allowed public route | `page_view` | Path from the route only. EN/AR locale, clean page location and no referrer or URL query in the payload. |
| Catalog, homepage and collection cards | `view_item_list`, `select_item` | Bounded list impressions and selected item. The stable list identifier comes from the page path. |
| Detail, wishlist and bag | `view_item`, `add_to_wishlist`, `add_to_cart`, `remove_from_cart`, `view_cart` | Existing catalog UUID/CUID, AED price and quantity. Cart events reflect successful actions or quantity deltas. Order-success cart clearing does not count as removal. |
| Checkout | `begin_checkout`, `add_shipping_info`, `add_payment_info` | Delivery and payment send only enumerated tier/type. No address, order reference, card data or free-text form fields. |
| Paid confirmation | `purchase` | Authorized order lookup plus reconciled historical price, quantities, discount, tax and shipping. |
| Confirmed refund | `refund` | Prepared accounting adapter for a confirmed refund with explicit allocation. Delivery stays disabled until the refund workflow stores the allocations and consent provenance. |
| Submitted internal search | `search` | `search_term` is the constant `(redacted)`. This counts searches without retaining free text. |

The route allowlist excludes account, authentication, order tracking, administrator pages, preview products and analytics page views on checkout confirmation. Purchase may be queued from the confirmation page on either language with no URL field from that response. GA4 direct mode flattens the ecommerce object and selects the configured stream with `send_to`. GTM mode writes a typed event with nested `ecommerce` and clears the preceding ecommerce object first. Only one mode can dispatch. Data layer entries are private to the application until a separately approved provider is installed. [GA4 recommended events](https://developers.google.com/analytics/devguides/collection/ga4/reference/events) · [GA4 ecommerce via GTM](https://developers.google.com/analytics/devguides/collection/ga4/ecommerce?client_type=gtm)

## Consent and attribution

- The footer has English and Arabic preferences with necessary, analytics and marketing categories. Analytics and marketing default to off. Necessary-only withdraws consent immediately, stops event dispatch and clears session attribution. Other same-origin tabs receive preference changes. Preferences stay separate from sign-in and cart storage.
- Use **Basic Consent Mode** at launch. Default `analytics_storage`, `ad_storage`, `ad_user_data` and `ad_personalization` to denied before initializing a provider. GTM should use a Consent Initialization template with Tag Manager consent APIs and consume `dha_consent`. GA4 direct sends consent updates through the approved tag callback. Hold marketing categories fully denied even if a local marketing preference is saved, until individual marketing releases are approved. [Google Consent Mode](https://developers.google.com/tag-platform/security/concepts/consent-mode) · [GTM consent template API](https://developers.google.com/tag-platform/tag-manager/templates/consent-apis)
- Allow only explicitly registered campaign codes and defined source/medium tokens in supported UTM parameters after analytics consent. Use non-personal codes prefixed `dha-` for campaigns, content and campaign IDs. Exclude `utm_term`, platform click identifiers, arbitrary query parameters, raw referrer, tracking tokens and free text. The current language switch preserves the existing URL query and same-origin session. Once consented, accepted attribution persists in session storage across eligible shopping routes and languages. Consent denial before navigating away intentionally forgoes collection. Existing canonical handling strips query parameters.
- Before adding a provider loader, review withdrawal handling and verify the provider makes zero requests before opt-in and after withdrawal. Automatic enhanced measurement, browser history page views, form capture, site-search capture, user-provided data and URL/referrer capture must stay off. Use a sanitized manual page location even for ecommerce events at checkout and reject private page URLs. Inspect requests after navigation and preference changes before approval. Analytics code never receives customer names, emails, phone numbers, addresses, card data or the raw order ID.

## Revenue integrity and limits

The authorized existing order resolver serves a narrow analytics projection only when requested. The projection requires `PAID` and rejects cancelled orders and any inconsistent money. Pending COD placement is operational order data, with no GA4 purchase or revenue. Paid COD is eligible when confirmed by the server and observed on the authorized success page. A card redirect, client-computed total, or webhook alone cannot emit a purchase.

Purchase discount is allocated proportionally from persisted order lines in minor units, with exact remainder distribution. GA4 `value` is net merchandise only, `shipping` and `tax` are separate, and COD and gift-card service fees are reconciled against the order total without being counted as merchandise. Product quantities and historical unit prices come from order lines. Amounts with unsupported or irreconcilable rounding are skipped. The event uses a deterministic non-order-facing transaction ID. A browser Web Lock and same-origin persistent marker guard concurrent tabs, retries and reloads, and a failed enqueue releases the marker. Where locks or storage cannot guarantee local deduplication, the client skips the purchase. GA4 deduplication by transaction ID remains a second layer. Never activate a second purchase tag or a webhook sender alongside this route without a shared durable delivery policy. [Discount handling](https://developers.google.com/analytics/devguides/collection/ga4/apply-discount) · [GA4 transaction deduplication](https://support.google.com/analytics/answer/12313109)

Conversion coverage is intentionally incomplete when the customer never returns, closes the page before confirmation, or pays COD later without revisiting. Consent changes and browser storage affect browser coverage. Durable tracking for these scenarios and refunds requires a reviewed consent-linked delivery ledger and authoritative settlement/refund allocations. This requires separate approval. Analytics observations should be reconciled to the store’s order ledger for financial reports.

## Exact release configuration

| Setting | Value after approval |
| --- | --- |
| `NEXT_PUBLIC_ANALYTICS_BRIDGE_ENABLED` | `true` only in the approved production build. Requires Vercel’s system-provided `NEXT_PUBLIC_VERCEL_ENV=production`. |
| `NEXT_PUBLIC_ANALYTICS_MODE` | `ga4` **or** `gtm`. |
| `NEXT_PUBLIC_GA4_ID` | The brand-owned web stream measurement ID, format `G-...`, in direct mode. |
| `NEXT_PUBLIC_GTM_ID` | The reviewed brand-owned web container ID, format `GTM-...`, in GTM mode. Configure the GA4 measurement ID inside that container. |
| `NEXT_PUBLIC_ANALYTICS_CAMPAIGN_CODES` | Optional comma-separated list of approved, non-personal `dha-...` codes. Empty by default. |
| `WEBMASTER_VERIFICATION_ENABLED` | Optional `true` for HTML verification on the production English root. It is independent of indexing. |
| `GOOGLE_SITE_VERIFICATION` | Bare token from the Google-supplied HTML verification meta tag. Use only for a URL-prefix property. |
| `BING_SITE_VERIFICATION` | Bare 32-character hexadecimal `msvalidate.01` token if choosing HTML verification. |

1. Create or select a brand-owned GA4 property and one web stream for the approved hostname, in UAE business time and AED reporting currency. Set access roles, retention and internal traffic rules before collection. Register locale or other genuinely needed custom dimensions.
2. Choose direct GA4 or GTM. In direct mode initialize one Google tag only after opted-in consent and set `send_page_view: false`; supply the approved `gtag` callback. In GTM mode authorize one container and configure one Google tag, also without automatic page views, with event-specific triggers for the table above. Set each event tag to require analytics consent. Read `ecommerce` values from the data layer and whitelist permitted context. Map `page_path` to the approved canonical origin when creating a manual page location. Never map arbitrary document URLs, referrers or unrestricted variables. Tag installation, startup ordering, transport retries and provider-network validation are separate launch work.
3. Keep Google Ads, Meta Pixel and Microsoft Clarity paused. Later, a reviewed allowlisted conversion adapter may use verified purchase value and the opaque transaction ID, subject to separate marketing consent. Enhanced conversion uploads, arbitrary field capture and replay/session recording require independent approval and validation.
4. Use GTM Preview or GA4 DebugView only after approval with an authorized test destination. Verify one event path, feature-specific consent, generated network payloads and one purchase per transaction.

## Webmaster operations after approval

- **Google Search Console**: Add a Domain property on the official domain. Place the Google-supplied TXT record at the host the console specifies, verify DNS propagation and keep the record installed. A URL-prefix property can use the app's optional HTML metadata instead. Verification alone does not authorize indexing. [Verify site ownership](https://support.google.com/webmasters/answer/9008080)
- **Bing Webmaster Tools**: Add the exact public site, or import the verified Google Search Console property under a brand-approved owner. Review imported data and any sitemap scope before import. Manual verification can use the Bing-provided DNS instructions or the optional HTML tag. [Bing site verification and import](https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b?action=learn&source=helpdocvnext&type=verificationtrouble)
- **Launch**: After production indexing approval, recheck canonical host, hreflang, robots and sitemap responses. Submit the canonical sitemap only through the authorized properties. Inspect representative English and Arabic URLs. Keep IndexNow disabled until separate approval under the [AI search launch plan](DEPLOY-18C_AI_SEARCH.md).

## Bilingual reporting strategy

Report consented EN and AR landing sessions, list/detail engagement, wishlist adds, cart views, shipping and payment progression, and confirmed purchases by source and registered campaign. Measure COD placement and collection separately in the internal ledger. Reconcile refunds there until the allocation adapter is approved. Track search frequency without query text. Use matched date ranges and disclose consent coverage, locale mix, attribution gaps and the distinction between checkout attempts and confirmed revenue.

## Local verification

- A fresh Chrome context exercised both languages on the homepage, catalog, shopping bag and checkout. Opt-in and withdrawal persisted when saved. The bridge remained disabled and the network trace recorded zero requests to the monitored analytics and marketing domains, with zero observed browser exceptions.
- Mocked destinations verified the GA4 and GTM dispatch paths independently, locale and AED, consent enforcement, campaign sanitization, ecommerce payloads, redacted searches, verified payments, browser purchase replay and balanced refund eligibility. Checkout/payment coverage used fixtures and existing regression tests without placing orders.
- Local HTML verified English and Arabic canonical and indexing protections. The sitemap remained empty. Signed-out account and administrator routes redirected to login, and the order API returned no purchase projection for an unauthorized missing order.

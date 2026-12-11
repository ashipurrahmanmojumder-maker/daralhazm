# DEPLOY-18C · AI search readiness

Local implementation and review drafts for DAR AL-HAZM PERFUME · 11 December 2026, UAE

## Discovery and crawler policy

| Surface | Launch policy | Control |
| --- | --- | --- |
| Google Search, AI Overviews and AI Mode | Allow public discovery after the existing production indexing gate is approved. Maintain crawlable HTML, snippet eligibility and visible facts. | Googlebot and applicable Search Console generative AI controls. [Google guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) · [Usage controls](https://developers.google.com/search/docs/fundamentals/gen-ai-controls) |
| Bing Search and Microsoft Copilot | Make eligible public pages crawlable and keep sitemap and on-page facts current. Scope any additional snippet controls after review. | Bingbot. [Bing webmaster guidelines](https://www.bing.com/webmasters/help/webmaster-guidelines-30fba23a) |
| ChatGPT Search | Allow the documented discovery crawler on eligible public routes at launch. Verify published IP access through the host/CDN if crawler requests are denied. | OAI-SearchBot. ChatGPT-User is user-initiated and may operate outside robots rules. [OpenAI crawler documentation](https://developers.openai.com/api/docs/bots) |
| Claude search and Apple Search | Allow the documented search crawlers on public content at launch. | Claude-SearchBot and Applebot. [Anthropic crawler documentation](https://privacy.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler) · [Applebot documentation](https://support.apple.com/en-ie/119829) |
| Model training and other AI uses | Keep GPTBot, ClaudeBot, Applebot-Extended and Google-Extended disallowed pending separate approval. Google-Extended covers certain training and grounding outside Google Search. | Individual robots groups. These directives apply to the documented agents and uses. Other actors and existing copies require separate handling. [Google-Extended scope](https://developers.google.com/crawling/docs/google-extended) |

The explicit search group appears only when the existing release gate returns an approved HTTPS origin. Its rules repeat the API exclusion because a specific group may supersede the wildcard group. The training exclusions apply even with the gate closed. Local and preview retain HTTP and HTML noindex and empty sitemaps. Robots directives govern cooperative crawlers. Server authorization protects private routes and data. Use host-level authentication for any private preview.

## Brand entity and structured data

- Public metadata and Organization/WebSite now use **DAR AL-HAZM PERFUME** consistently. The root English homepage is the single publisher graph source, with stable IDs and both supported locale codes. The website URL comes from the gated origin. The Arabic homepage remains discoverable through localized HTML and hreflang after approval.
- The current homepage story and four collection names describe the public offering. Draft business description for approval: “DAR AL-HAZM PERFUME presents a collection of Arabian fragrances, including perfumes, oud and attar, bakhoor, and fragrance gift sets.” Arabic draft: «تقدّم DAR AL-HAZM PERFUME مجموعة من العطور العربية، تشمل العطور والعود والزيوت العطرية والبخور ومجموعات هدايا العطور.» The live story and available stock need their own editorial and catalog verification.
- Obtain approved Arabic brand spelling, final hostname, official logo asset, authorized public support channels, and verified social URLs. Review CMS branding and footer/contact content for placeholders or legacy names. Add `alternateName`, `logo`, `contactPoint` or `sameAs` only after verification. Keep address, history, awards and manufacturer claims out of the graph until documented.
- Product and Offer take name, visible price, AED, availability, canonical and public images from the same server-rendered catalog record. The graph rejects drafts, archived and reserved preview slugs, invalid images and nonpositive prices. Rich-text short descriptions that do not have a plain-text equivalent are omitted from JSON-LD. BreadcrumbList follows the visible English breadcrumb. Arabic product graphs stay excluded while official copy is incomplete. Validate genuine published HTML and rich results after launch approval.
- Use plain HTML FAQs for customer questions. Google’s current Search guidance does not require special AI markup, and Google removed its FAQ rich result feature. [Google AI Search guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) · [Search documentation updates](https://developers.google.com/search/updates)

## Bilingual editorial drafts for approval

These drafts live in repository documentation. Review both languages and confirm every related product and policy before creating public routes.

### How to choose an Arabian perfume · كيف تختار عطراً عربياً؟

Start with a fragrance family you enjoy, such as woody or floral. Compare the listed notes and format, then try samples if available. Give each scent time to develop before deciding.

ابدأ بالعائلة العطرية التي تفضّلها، مثل الخشبية أو الزهرية. قارن النوتات وطريقة الاستخدام، وجرّب عيّنة إن توفّرت. امنح كل عطر وقتاً ليكشف عن طابعه قبل الاختيار. [The Perfume Society](https://perfumesociety.org/discover-perfume/an-introduction/faq/)

### Oud and attar · ما الفرق بين العود والزيت العطري؟

Oud refers to agarwood or its scent profile. Attar is a traditional term for a perfume oil. The two can overlap: an attar may have an oud scent. Check the product’s approved ingredient information if the source matters to you.

يشير العود إلى خشب العود أو طابعه العطري، بينما يُستخدم مصطلح «العطر الزيتي» لوصف صيغة عطرية تقليدية. وقد يجتمع الاثنان في زيت عطري بطابع العود. راجع بيان المكوّنات المعتمد إذا كان مصدرها مهماً لك. [Agarwood](https://perfumesociety.org/ingredients-post/agarwood/) · [Attar terminology](https://perfumesociety.org/wp-content/uploads/2018/06/SL31.OnlineIssue.pdf#page=13)

### Eau de Parfum and Extrait de Parfum · ما الفرق بين أو دو بارفان وإكستريت دو بارفان؟

Extrait typically denotes a higher concentration than Eau de Parfum. Compare the maker’s stated concentration and scent description for each product. The format alone does not establish wear time.

يشير إكستريت دو بارفان عادةً إلى تركيز أعلى من أو دو بارفان. قارن التركيز المعلن ووصف الرائحة لكل عطر، فاسم الصيغة وحده لا يحدّد مدة بقائه. [Concentration overview](https://osmetheca.be/en/faq/concentrations-formats/difference-between-eau-de-parfum-and-extrait.html)

### Top, heart and base notes · كيف تقرأ النوتات العطرية؟

Top notes describe the first impression. Heart notes describe the central character as the perfume develops. Base notes describe the character that remains later. These labels describe scent impressions and are distinct from the ingredient list.

تصف النوتات العليا الانطباع الأول، وتكشف نوتات القلب عن طابع العطر مع تطوّره، بينما تصف نوتات القاعدة الأثر الذي يبقى لاحقاً. هذه أوصاف للرائحة وتختلف عن قائمة المكوّنات. [The Perfume Society](https://perfumesociety.org/discover-perfume/an-introduction/faq/)

### Woody, floral, amber and musk · خشبية وزهرية وعنبرية ومسكية

Use these terms as browsing cues. Woody can evoke cedar or sandalwood, floral can evoke rose or jasmine, amber describes a warm style, and musk may feel soft or powdery. A fragrance may fit more than one description.

استخدم هذه الأوصاف لتسهيل الاختيار. قد توحي النوتات الخشبية بالأرز أو الصندل، والزهرية بالورد أو الياسمين، والعنبرية بالدفء، والمسكية بالنعومة أو بلمسة بودرية. وقد يجمع العطر الواحد أكثر من طابع. [The Perfume Society](https://perfumesociety.org/discover-perfume/an-introduction/faq/)

### Bakhoor safety · كيف تستخدم البخور بأمان؟

Follow the burner and product instructions. Place the burner on a stable heat-resistant surface away from flammable objects and out of children’s reach. Never leave burning bakhoor unattended, and make sure it is fully extinguished before leaving.

اتّبع تعليمات المبخرة والمنتج. ضع المبخرة على سطح ثابت مقاوم للحرارة، بعيداً عن المواد القابلة للاشتعال ومتناول الأطفال. لا تترك البخور مشتعلاً من دون مراقبة، وتأكّد من انطفائه تماماً قبل المغادرة. [Fire and rescue guidance](https://manchesterfire.gov.uk/your-safety/home-fire-safety/candle-safety/ceremonial-burning-practices/) · [Incense burner guidance](https://www.firescotland.gov.uk/at-home/candle-safety/)

### Perfume storage · كيف تحفظ عطرك؟

Keep the bottle closed when you are not using it. Store it out of direct sunlight and away from heat, and follow any product-specific storage directions.

أغلق الزجاجة بعد الاستخدام، واحفظها بعيداً عن أشعة الشمس المباشرة والحرارة، مع الالتزام بأي تعليمات خاصة بالمنتج. [The Perfume Society](https://perfumesociety.org/discover-perfume/an-introduction/faq/)

### Choosing a gift set · كيف تختار مجموعة عطور للإهداء؟

Start with the recipient’s favourite scent or format. If you are unsure, consider a discovery set if available. Confirm the contents, sizes and approved exchange terms on the product and policy pages.

ابدأ بالرائحة أو الصيغة التي يفضّلها متلقّي الهدية. وإذا لم تكن متأكداً، ففكّر في مجموعة اكتشاف إن توفّرت. راجع محتويات المجموعة وأحجامها وشروط الاستبدال المعتمدة في صفحتي المنتج والسياسة.

### Common customer questions · أسئلة متكررة

- **Does an oud note tell me what is in the formula?** It describes the scent. Refer to the approved ingredient information for the composition. **هل توضح نوتة العود مكوّنات العطر؟** إنها تصف الرائحة. يُرجى مراجعة بيان المكوّنات المعتمد لمعرفة التركيبة.
- **Where can I check the bottle size?** Look for the labeled volume in the product specifications or selected variant. **أين أجد حجم الزجاجة؟** راجع الحجم الموضّح ضمن مواصفات المنتج أو الخيار المحدّد.
- **Can I return a gift set?** Check the published return policy and the conditions for your item before ordering. **هل يمكنني إرجاع مجموعة هدايا؟** راجع سياسة الإرجاع المنشورة والشروط الخاصة بالمنتج قبل الطلب.

Editorial template per locale: question as heading; one-sentence answer; short explanation with documented examples; source and review date; one relevant clean collection or verified product link. Use a semantic article and correct language direction. Add alternates and sitemap entries only after both locale versions meet approval. Avoid claims about similarity, longevity, health, origin or ingredients without evidence.

## Product knowledge and proposed fields

| Attribute | Current support | Publication rule or proposal |
| --- | --- | --- |
| Name and descriptions | Product name, English descriptions and SEO fields | Preserve official name. Use approved Arabic copy and release fields from the [18B schema proposal](DEPLOY-18B_PRODUCT_SEO_SCHEMA_PROPOSAL.md). |
| Family and notes | Category and tags, including Top/Heart/Base tag convention | Use verified tags only. For a larger catalog, propose a controlled family vocabulary and ordered notes with independently approved labels per locale. |
| Concentration and volume | Preview fields and generic variant option labels, with shipping dimensions separate | Do not infer concentration from category or volume from package dimensions. Propose nullable concentration, labeled numeric volume and unit. Capture size per sellable variant if it varies, with authoritative price and inventory. |
| Price, availability and imagery | Published product price, stock, ordered gallery, featured image and EN/AR alt text | Use localized AED formatting and authoritative stock. Use descriptive image alt with name fallback. Omit unverified images and data from the graph. |
| Usage, ingredients and safety | Legacy care text and no dedicated bilingual verified label record | Propose nullable per-locale usage, ingredients and warnings tied to reviewed packaging or supplier evidence, with review date and ownership. Show only approved applicable copy. |
| Shipping and returns | Delivery settings and policy content | Verify rules, zones, charges, returns criteria and product exceptions before representing them in product summaries or merchant markup. |

Suggested product template: official name as H1; verified family, format and volume; price/availability; gallery; description and notes; approved use, safety and ingredients; delivery and return links. Omit empty optional sections. The proposed fields require separate schema and editorial approval.

## IndexNow and optional machine-readable content

IndexNow is an optional discovery notification after launch. Prepare a server-only publisher driven by reviewed creates, edits, and removals of canonical public URLs. Require both the existing production indexing gate and a separate opt-in switch. Use a canonical same-host verification key file, deduplicate and batch eligible canonical URLs, exclude query URLs and drafts/private routes, and permit removals only from a historically published URL ledger. Use the protocol’s documented JSON payload and capped retries for rate limits or transient errors. Log counts and response codes without customer information. Test the request builder with mocked transport and verify success and failure cases before activation. No runtime sender, key file, or outbound requests are present in this checkpoint. [IndexNow protocol](https://www.indexnow.org/documentation)

Defer `llms.txt`. An experiment could index links to approved public guides after launch if there is a clear consumer and owner for updates. HTML, canonical links and sitemap remain the primary discovery sources. [Google AI optimization guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)

## Measurement and launch approval

| Source | Measure after approval |
| --- | --- |
| Google Search Console | Verify domain ownership, monitor indexed canonicals, impressions, clicks and CTR by page and UAE geography. Use the generative AI performance report when available to the property and retain separate English and Arabic route segments. [Google guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) |
| Bing Webmaster Tools and AI Performance | Verify the property, check coverage and crawl errors, and compare cited pages, total citations and grounding queries over consistent time windows. [Bing metrics](https://www.bing.com/webmasters/help/ai-performance-9f8e7d6c) |
| ChatGPT and other referral traffic | Classify observed referrals and explicit provider attribution parameters separately. Track canonical landing route, locale and aggregate engagement. Direct traffic with missing attribution remains unassigned. |
| Organic conversion | Measure consenting sessions through product view, cart, checkout and confirmed purchase. Deduplicate purchases internally. Exclude staff, synthetic sessions and payments, and keep email, phone and order tokens out of telemetry. |
| Brand mentions and AI citations | Sample a fixed set of bilingual UAE prompts monthly. Record date, platform, displayed citation URL and factual accuracy. Track source corrections and report trends as observations. |

1. Approve brand identity, source-backed product and editorial facts, Arabic copy, policy details and the final HTTPS origin.
2. Inspect the live release candidate without opening indexing. Verify crawlable SSR HTML, canonicals, alternates, noindex and private redirects, and validate structured data against genuine catalog content.
3. Obtain separate approval for public indexing, Search Console/Bing properties and sitemap submissions. Confirm crawler and training choices separately.
4. Approve consent settings, conversion instrumentation and IndexNow as independent changes. Start recording post-launch baselines with locale and acquisition segmentation.

## Validation evidence

- Focused SEO, locale and storefront-read suites passed all 24 checks, including simulated approved-release and preview crawler rules, entity IDs, visible offer facts, and exclusions for draft and preview markup.
- Local HTTP verified English and Arabic headings and collection links in the original HTML, LTR and RTL, clean UTM canonicals, language alternates, the English prefix 308, unknown product and collection 404s, and the unauthenticated dashboard redirect. Arabic editorial content and fictional product details remained noindex. Robots.txt served training exclusions and the sitemap contained zero URLs. Preview and approved-release policy were exercised through fixture environment values only.
- TypeScript, ESLint with 87 warnings, 167 full regression tests, 12 native unit tests and an isolated production build with placeholder database URLs passed. Live crawler access, rich-result eligibility and referral attribution remain launch checks.

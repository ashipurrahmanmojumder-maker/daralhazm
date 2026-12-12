# Protected Preview online authentication

## Free Valkey setup

The storefront Preview is currently fail-closed because its rate-limit provider is absent. Use one dedicated Aiven for Valkey Free service in an eligible Aiven organization. Select the exact Free plan and verify zero cost before creating it. The plan has one service per type, no fixed region or managed pooling, and may pause for inactivity. Keep the service separate from other applications. [Aiven Free Valkey](https://aiven.io/docs/products/valkey/concepts/valkey-free-tier)

Keep default TLS and a publicly trusted service certificate. The adapter accepts the TLS Service URI from Aiven, normalizes its scheme for the driver, and enforces certificate validation and TLS 1.2 or newer. Save it privately as PREVIEW_VALKEY_URL in the Git-ignored .env.preview.local. After validation, place the same value in a sensitive Vercel Preview-only variable. Old services requiring a private CA need a separately reviewed trust configuration. [Aiven TLS documentation](https://aiven.io/docs/products/valkey/howto/manage-ssl-connectivity)

The driver connects via outbound TLS TCP from Vercel Node Functions. It reuses one connection per warm process, disables the offline queue and automatic command resend, and times out closed if the service is unavailable. Confirm actual egress, regional latency, Free service quota and permitted commands on the protected deployment. Avoid opening additional pools. Watch connection count, eviction and memory saturation, since an evicted limiter key can shorten enforcement. The local tests mock network transport; hosted compatibility depends on this probe.

## Acceptance gate

1. Prove certificate-validated authenticated PING using the actual isolated service. Confirm there is no endpoint or credential reuse. Test only synthetic keys under the Preview namespace and allow TTL cleanup.
2. Run clients in independent Node processes against the same service. For a five-per-minute synthetic key, verify exactly five successes under concurrent calls, policy and namespace isolation, finite expiry and window recovery. Verify an invalid URI, missing service, timeout and failed response deny admission. Compare local and hosted command latency.
3. Verify the patched hosted Node 24.x runtime is 24.24.0 or newer, review and approve the exact candidate, and deploy under existing Vercel Authentication. Keep the known-good protected storefront deployment available.
4. Exercise normal CSRF, session cookies, rate limiting and authorization, including anonymous and CUSTOMER rejection on administrator routes and order ownership checks. Keep noindex, payment and notification restrictions in place until each test is separately authorized.

## Preview administrator and functional test sequence

The existing Development bootstrap is endpoint-bound to Development. Prepare a separate Preview-only entry point after the live service test. Verify the exact Preview direct and pooled hosts, TLS, existing User count and intended administrator identity. Collect the password through a private masked terminal, use the application's Argon2id implementation, verify mailbox ownership through an approved process and write exactly one account transactionally. Query role and verification status independently. Never copy a Development account, bypass ownership verification or print secrets. Request separate approval before the account write or any test email.

Then establish a bounded test plan for one synthetic customer registration and sign-in, administrator dashboard and product permissions, synthetic product setup, COD checkout, order ownership and tracking. Request approval for persistent records and all sandbox payment actions. Use a separate Stripe sandbox with signed Preview webhook delivery and approved test payment settings. Keep production and existing orders untouched, and keep real payments and marketing off.


For rate-limit integrity, confirm the service memory policy is noeviction before enabling hosted login. Aiven documents noeviction as its default. Treat quota exhaustion as an availability failure, and observe eviction and memory metrics. Registration separately requires an approved Preview sender and the exact protected verification-link origin. A Valkey service does not replace ownership verification. [Aiven Valkey parameters](https://aiven.io/docs/products/valkey/reference/advanced-params)

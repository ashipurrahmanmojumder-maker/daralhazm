# DAR AL-HAZM PERFUME Stripe sandbox setup

## Active integration

The checkout uses Stripe-hosted Checkout in payment mode. The existing `POST /api/payment-intent` route creates a Checkout Session. Stripe creates its PaymentIntent and sends signed events to `POST /api/webhook`. Use the application checkout to retain the order reference in intent metadata. A standalone Stripe CLI fixture does not prove that an application order was paid. [Stripe webhook guide](https://docs.stripe.com/webhooks)

Money is stored in AED in the current schema. The payment boundary converts valid two-decimal totals to integer fils, so AED 159.50 becomes 15950. The Stripe path requires at least AED 2.00, disables Adaptive Pricing and verifies the exact amount, status and currency at confirmation. The store's order remains the shipping-address source. [Stripe currency and minimum charge documentation](https://docs.stripe.com/currencies)

## After sandbox configuration approval

1. Select a dedicated Stripe sandbox and confirm the selected environment in Dashboard and the Stripe CLI. Keep the development database and Redis bindings in the existing ignored `.env.local`.
2. Set `STRIPE_SECRET_KEY` privately to a sandbox `sk_test_` key. A sandbox `rk_test_` key may be used if it has the necessary Checkout Sessions permissions. The server rejects live keys.
3. Use Stripe's supported CLI to log into that sandbox. Run the local listener with the actual loopback port. This app consumes a snapshot event. Save the listener's private signing secret in `STRIPE_WEBHOOK_SECRET` and keep the listener running. Use this listener's secret for localhost. [Stripe CLI and local webhook documentation](https://docs.stripe.com/webhooks#local-listener)

   ```powershell
   stripe listen --events payment_intent.succeeded --forward-to http://127.0.0.1:3487/api/webhook
   ```

4. Set `NEXT_PUBLIC_URL=http://127.0.0.1:3487` for the server-generated Stripe return URLs. Ensure `APP_URL` uses the same local origin for the rest of the app. `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` is optional and unused by hosted checkout. The dormant Elements component accepts only a sandbox `pk_test_` key.
5. After separate approval for test transactions and data writes, enable the Stripe toggle in development payment settings and test card success, decline, browser cancellation, and webhook replay using synthetic orders and Stripe-provided test cards. Keep the email provider mocked or obtain separate approval for actual email. Verify the webhook and order totals before testing wallets. [Stripe testing documentation](https://docs.stripe.com/testing)

## Limits and checkpoint

Hosted card Checkout can show Apple Pay and Google Pay when Stripe account settings, customer device/browser and wallet eligibility permit. Validate each on an eligible device in the sandbox before promising support. The app creates card Checkout Sessions and does not use Apple Pay and Google Pay as separate API payment-method identifiers. [Stripe Checkout payment methods](https://docs.stripe.com/payments/checkout/payment-methods)

Current order IDs prevent repeat creation for the same owner and attempt. Same-tab reload recovery depends on usable browser session storage and unchanged checkout details. A new attempt is independent. Stripe Session creation is bounded to the order's first 23 hours to stay within Stripe's idempotency-key retention. Safely reopening expired orders requires persisted attempt and session state. [Stripe idempotent requests](https://docs.stripe.com/api/idempotent_requests)

Automatic reservation release, session reconciliation, COD collection reconciliation, cancellation/refund processing and partial-refund accounting are pending. A future migration proposal should store provider attempt and event identifiers, currency and minor units, reservation expiry and release, and refund amount/status. Payment finalization and the DEPLOY-14 email outbox should be written in the same transaction. An email-provider outage must not reverse payment state.

Stop at the Stripe test account configuration checkpoint.

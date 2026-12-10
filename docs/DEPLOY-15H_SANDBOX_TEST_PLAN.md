# DEPLOY-15H sandbox execution plan

This plan awaits approval. Target only the Neon development database at ep-lucky-pine-bbofj4f1 and the UAE Stripe sandbox account ending in o8Mdn2. Keep real email and push delivery disabled. Preserve the existing AED 156.75 paid order and its associated data.

## Maximum write scope

| Resource | Maximum |
|---|---:|
| Synthetic orders, one line each | 4 |
| Stripe-hosted sessions | 2 |
| Stripe card submissions | 2, one published decline fixture and one successful test card |
| Stripe session expiration calls | 1 |
| Stripe refunds | 2, AED 50.00 and AED 106.75 |
| Temporary configuration rows | 2, one StoreSettings and one PaymentSetting |
| Existing product changes | Temporarily activate the existing AED 135 draft and restore its draft status |
| Synthetic inventory reservation rows | 4 |
| Synthetic Checkout attempts | 2 |
| Synthetic webhook events | 12 distinct events for the two sessions and two refunds. Replays reuse event IDs. |
| COD audit entries | 2, one discrepancy and one verified collection |
| Outbox jobs | 6 at most, using only mock delivery for up to four explicitly listed order IDs |

No synthetic user account, new product, media, or real message is required. Expected app-side order-line and internal notification rows are four each. Retain synthetic orders and lifecycle audit evidence for inspection. Remove only the two temporary configuration rows after confirming they have no surviving references. Restore the draft status. Preserve the two net units consumed by the paid card and delivered COD orders.

## Steps and independent checkpoints

1. Reconfirm both development URLs, the sandbox account, zero unrelated lifecycle work, the verified administrator, and 8 units at AED 135. Fingerprint the protected paid order and its lines. Record the temporary setting IDs before writes. Use 5% test VAT, AED 15 delivery, and a zero COD surcharge for the rehearsal. Use the exact synthetic order marker in every fixture. Keep the sandbox webhook listener filtered to relevant event types.
2. Create card order A and start Hosted Checkout once. Expected charge is AED 156.75, or 15,675 fils. Repeat the initiation request and verify session identity. Submit one official decline fixture, confirm the attempt stays payable and stock stays at 7, then submit one official success card in the same session. Pause processing while the verified success event is stored. Run one reconciliation pass and verify paid, processing, and consumed reservation rows without another stock deduction. Replay the same event and deliver the recorded decline again after success. Verify one event record per provider ID and no status reversal.
3. Create card orders B and C concurrently, without submitting any additional payment. Open one session for B and create no provider attempt for C. Latest stock should be 5. Expire B's single sandbox session with the authorized provider call and confirm the real signed expiry queues. For C, use only the approved synthetic reservation's deadline override after proving that no payment attempt exists. Run two one-shot reconciliations concurrently. Verify exactly one release per reservation and stock at 7. Replay the expiry and confirm the inventory count remains unchanged.
4. Queue AED 50.00 and AED 106.75 sequentially against order A, enabling refund submission only for these two approved requests. Verify the first refund leaves payment status paid, and the second marks the order refunded. Check both provider IDs and exact integer amounts. Attempt an out-of-balance request against the local authorization path and verify the rejection precedes any provider call. Refunds leave original AED 156.75 and stock unchanged.
5. Create COD order D and attempt collection before delivery to verify rejection. Advance fulfillment with the verified administrator and record one discrepancy, then one verified AED 156.75 collection. Stock finishes at 6. Assert the collection and audit rows, the original order total, and that only the verified record advances payment status.
6. With real email delivery off and Resend unavailable to the test process, invoke the guarded email-fixtures command only with the four synthetic order IDs. Verify mock acceptance, stable email event keys, and no duplicate submissions on a repeated pass. Reconcile or stop on unexpected amounts, provider identity, extra rows, or ambiguous payment results.
7. Restore the configuration baseline and product status under scope guards, evict only the temporary settings cache key if it contains the test fixture, and return the lifecycle and refund switches to off. Check the protected-order fingerprint again. Retain the synthetic audit rows and confirm no process schedules a worker.

After approval, keep worker invocations manual. The refund flag is separate from lifecycle approval. Real email remains disabled throughout.

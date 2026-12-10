# Payment lifecycle persistence proposal

This proposal requires migration review, an isolated rehearsal and explicit approval. Preserve the existing 16 migrations.

| Proposed record | Fields and invariants |
|---|---|
| PaymentAttempt | Order FK with deletion restricted, provider account and mode, unique nullable Checkout Session and PaymentIntent IDs, AED minor units, attempt generation, state, idempotency key, expiration and reconciliation timestamps. Enforce at most one chargeable attempt per order. |
| InventoryReservation | One row per order line, product FK with history protection, positive reserved quantity, expiration and mutually exclusive consumed/released timestamps. Index unreconciled reservations by deadline. |
| PaymentEvent | Unique provider account, mode and event ID, event kind, attempt reference, processing status and retry timestamp. Store only the identifiers and fields required to reconcile. |
| PaymentRefund | Order and payment attempt references, unique request and provider refund IDs, amount in minor units, reason, operator, provider status and timestamps. Reserve refundable balance under an order lock. |
| CodCollection | Unique order, exact cash amount, collection time, operator, courier reference and discrepancy state. Record corrections as distinct audit events. |
| EmailOutbox | Reuse the DEPLOY-14 proposal. Persist order locale and the logical email event atomically with each applicable payment or refund transition. |

Keep original order and item prices immutable. Replace cascading order history deletion with restrictive references or preserved snapshots. Plan an authorized anonymization workflow that preserves ownership boundaries. Backfill from verified history, leaving ambiguous legacy reservations untouched.

Persist reservations and attempts before session creation. Retry the same key within the provider retention period. Reconcile ambiguous creation or expiration with Stripe before releasing stock. A periodic worker handles missed events and orders abandoned before an attempt exists. Verified webhook events must apply conditional transitions and persist their processed state atomically.

A refund creation control should require a verified administrator, CSRF validation, explicit amount, confirmation and a durable refund request with a stable provider key. Reconcile ambiguous outcomes before retrying outside the key window. Record partial and full refunds as separate accounting events. A refund does not restock merchandise. Accept physical returns separately.

Rehearse missed and duplicate events, declined then successful cards, abandoned reservations, uncertain Checkout creation, concurrent COD cancellation and collection, pending and failed refunds, and a sequence of confirmed partial refunds totaling the original payment. Verify one deduction or release per reservation and no changes to historical amounts. Use synthetic orders only.

## DEPLOY-15D review artifacts

The [SQL draft](DEPLOY-15D_payment_lifecycle.review.sql) and [Prisma schema patch](DEPLOY-15D_payment_schema.review.patch) describe one additive migration with six new tables, four new enums, indexes and constraints. The patch adds inverse relations without adding columns to existing tables. The SQL creates empty tables in a transaction, uses a five-second lock timeout, and does not backfill or alter existing rows or foreign keys. Existing-table FK dependencies can still briefly take locks.

The SQL-only checks enforce valid amounts, reservation terminal exclusivity, worker lease consistency, at most one chargeable or paid attempt per order and at most one verified COD collection per order. Prisma cannot express the partial indexes and checks in this candidate. Verify them independently in PostgreSQL during rehearsal. Cross-row limits such as cumulative refunds, exact cash amounts, and equality of reserved and order-line quantities require transaction-level checks in the application.

Roll out worker and dual-write changes separately after the schema rehearsal. Preserve ambiguous legacy orders for manual reconciliation. Existing cascading foreign keys and account anonymization require separate compatibility review. If an isolated rehearsal fails, stop and preserve the failing statement and logs. Do not reset, rewrite prior migrations or remove populated lifecycle tables as an application rollback.

-- Review only. Requires separate approval and isolated rehearsal.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- CreateEnum
CREATE TYPE "PaymentAttemptState" AS ENUM ('CREATING', 'OPEN', 'UNCERTAIN', 'PAID', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentRefundState" AS ENUM ('REQUESTED', 'UNCERTAIN', 'PENDING', 'SUCCEEDED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CodCollectionState" AS ENUM ('VERIFIED', 'DISCREPANCY');

-- CreateEnum
CREATE TYPE "ReconciliationJobState" AS ENUM ('PENDING', 'RUNNING', 'COMPLETED', 'DEAD');

-- CreateTable
CREATE TABLE "PaymentAttempt" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "providerAccount" TEXT NOT NULL,
    "sandbox" BOOLEAN NOT NULL,
    "generation" INTEGER NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "checkoutSessionId" TEXT,
    "paymentIntentId" TEXT,
    "expectedMinor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'AED',
    "state" "PaymentAttemptState" NOT NULL DEFAULT 'CREATING',
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "nextReconcileAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PaymentAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryReservation" (
    "orderItemId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "consumedAt" TIMESTAMPTZ(3),
    "releasedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventoryReservation_pkey" PRIMARY KEY ("orderItemId")
);

-- CreateTable
CREATE TABLE "PaymentEvent" (
    "id" TEXT NOT NULL,
    "attemptId" TEXT,
    "providerAccount" TEXT NOT NULL,
    "sandbox" BOOLEAN NOT NULL,
    "providerEventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "objectId" TEXT NOT NULL,
    "state" "ReconciliationJobState" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leaseUntil" TIMESTAMPTZ(3),
    "leaseToken" TEXT,
    "processedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentRefund" (
    "id" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "requestKey" TEXT NOT NULL,
    "providerRefundId" TEXT,
    "amountMinor" INTEGER NOT NULL,
    "state" "PaymentRefundState" NOT NULL DEFAULT 'REQUESTED',
    "operatorId" TEXT,
    "reasonCode" TEXT NOT NULL,
    "nextReconcileAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PaymentRefund_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CodCollection" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "requestKey" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "state" "CodCollectionState" NOT NULL,
    "operatorId" TEXT NOT NULL,
    "courierReference" TEXT,
    "collectedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CodCollection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailOutbox" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "logicalEventKey" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "locale" VARCHAR(5) NOT NULL,
    "templateVersion" INTEGER NOT NULL,
    "encryptedSnapshot" BYTEA,
    "state" "ReconciliationJobState" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leaseUntil" TIMESTAMPTZ(3),
    "leaseToken" TEXT,
    "providerMessageId" TEXT,
    "acceptedAt" TIMESTAMPTZ(3),
    "lastErrorCode" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailOutbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaymentAttempt_state_nextReconcileAt_idx" ON "PaymentAttempt"("state", "nextReconcileAt");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentAttempt_orderId_generation_key" ON "PaymentAttempt"("orderId", "generation");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentAttempt_providerAccount_sandbox_idempotencyKey_key" ON "PaymentAttempt"("providerAccount", "sandbox", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentAttempt_providerAccount_sandbox_checkoutSessionId_key" ON "PaymentAttempt"("providerAccount", "sandbox", "checkoutSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentAttempt_providerAccount_sandbox_paymentIntentId_key" ON "PaymentAttempt"("providerAccount", "sandbox", "paymentIntentId");

-- CreateIndex
CREATE INDEX "InventoryReservation_expiresAt_idx" ON "InventoryReservation"("expiresAt");

-- CreateIndex
CREATE INDEX "PaymentEvent_state_nextAttemptAt_idx" ON "PaymentEvent"("state", "nextAttemptAt");

-- CreateIndex
CREATE INDEX "PaymentEvent_attemptId_idx" ON "PaymentEvent"("attemptId");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentEvent_providerAccount_sandbox_providerEventId_key" ON "PaymentEvent"("providerAccount", "sandbox", "providerEventId");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentRefund_requestKey_key" ON "PaymentRefund"("requestKey");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentRefund_providerRefundId_key" ON "PaymentRefund"("providerRefundId");

-- CreateIndex
CREATE INDEX "PaymentRefund_attemptId_state_idx" ON "PaymentRefund"("attemptId", "state");

-- CreateIndex
CREATE INDEX "PaymentRefund_state_nextReconcileAt_idx" ON "PaymentRefund"("state", "nextReconcileAt");

-- CreateIndex
CREATE UNIQUE INDEX "CodCollection_requestKey_key" ON "CodCollection"("requestKey");

-- CreateIndex
CREATE INDEX "CodCollection_orderId_createdAt_idx" ON "CodCollection"("orderId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "EmailOutbox_logicalEventKey_key" ON "EmailOutbox"("logicalEventKey");

-- CreateIndex
CREATE UNIQUE INDEX "EmailOutbox_providerMessageId_key" ON "EmailOutbox"("providerMessageId");

-- CreateIndex
CREATE INDEX "EmailOutbox_state_nextAttemptAt_idx" ON "EmailOutbox"("state", "nextAttemptAt");

-- CreateIndex
CREATE INDEX "EmailOutbox_orderId_idx" ON "EmailOutbox"("orderId");

-- AddForeignKey
ALTER TABLE "PaymentAttempt" ADD CONSTRAINT "PaymentAttempt_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryReservation" ADD CONSTRAINT "InventoryReservation_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentEvent" ADD CONSTRAINT "PaymentEvent_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "PaymentAttempt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRefund" ADD CONSTRAINT "PaymentRefund_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "PaymentAttempt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CodCollection" ADD CONSTRAINT "CodCollection_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailOutbox" ADD CONSTRAINT "EmailOutbox_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- SQL-only protections. Verify these separately after an approved rehearsal.
ALTER TABLE "PaymentAttempt"
    ADD CONSTRAINT "PaymentAttempt_aed_amount_check" CHECK ("currency" = 'AED' AND "expectedMinor" BETWEEN 200 AND 99999999),
    ADD CONSTRAINT "PaymentAttempt_generation_check" CHECK ("generation" > 0);

CREATE UNIQUE INDEX "PaymentAttempt_one_chargeable_or_paid_order"
    ON "PaymentAttempt" ("orderId") WHERE "state" IN ('CREATING', 'OPEN', 'UNCERTAIN', 'PAID');

ALTER TABLE "InventoryReservation"
    ADD CONSTRAINT "InventoryReservation_quantity_check" CHECK ("quantity" > 0),
    ADD CONSTRAINT "InventoryReservation_terminal_state_check" CHECK ("consumedAt" IS NULL OR "releasedAt" IS NULL);

ALTER TABLE "PaymentRefund"
    ADD CONSTRAINT "PaymentRefund_amount_check" CHECK ("amountMinor" BETWEEN 1 AND 99999999);

ALTER TABLE "CodCollection"
    ADD CONSTRAINT "CodCollection_amount_check" CHECK ("amountMinor" BETWEEN 0 AND 99999999);

CREATE UNIQUE INDEX "CodCollection_one_verified_order"
    ON "CodCollection" ("orderId") WHERE "state" = 'VERIFIED';

ALTER TABLE "PaymentEvent"
    ADD CONSTRAINT "PaymentEvent_attempt_count_check" CHECK ("attempts" >= 0),
    ADD CONSTRAINT "PaymentEvent_lease_check" CHECK (
        ("state" = 'RUNNING' AND "leaseToken" IS NOT NULL AND "leaseUntil" IS NOT NULL) OR
        ("state" <> 'RUNNING' AND "leaseToken" IS NULL AND "leaseUntil" IS NULL)
    ),
    ADD CONSTRAINT "PaymentEvent_processed_check" CHECK ("state" <> 'COMPLETED' OR "processedAt" IS NOT NULL);

ALTER TABLE "EmailOutbox"
    ADD CONSTRAINT "EmailOutbox_attempt_count_check" CHECK ("attempts" >= 0),
    ADD CONSTRAINT "EmailOutbox_locale_check" CHECK ("locale" IN ('en', 'ar') AND "templateVersion" > 0),
    ADD CONSTRAINT "EmailOutbox_lease_check" CHECK (
        ("state" = 'RUNNING' AND "leaseToken" IS NOT NULL AND "leaseUntil" IS NOT NULL) OR
        ("state" <> 'RUNNING' AND "leaseToken" IS NULL AND "leaseUntil" IS NULL)
    ),
    ADD CONSTRAINT "EmailOutbox_acceptance_check" CHECK (
        "state" <> 'COMPLETED' OR ("acceptedAt" IS NOT NULL AND "providerMessageId" IS NOT NULL)
    );

COMMIT;

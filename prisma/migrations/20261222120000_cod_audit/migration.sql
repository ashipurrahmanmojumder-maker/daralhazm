-- Review only. No backfill or changes to existing order rows.
CREATE TABLE "CodEvent" (
  "requestKey" TEXT PRIMARY KEY,
  "orderId" TEXT NOT NULL REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "operatorId" TEXT NOT NULL,
  "before" "OrderStatus" NOT NULL,
  "after" "OrderStatus" NOT NULL,
  "outcome" TEXT NOT NULL CHECK ("outcome" IN ('PROCESSING','SHIPPED','DELIVERED','CANCELLED','VERIFIED','DISCREPANCY')),
  "reason" TEXT,
  "legacyVerified" BOOLEAN NOT NULL DEFAULT false,
  "restoredUnits" INTEGER NOT NULL DEFAULT 0 CHECK ("restoredUnits" >= 0),
  "expectedMinor" INTEGER,
  "receivedMinor" INTEGER,
  "courierReference" TEXT,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "CodEvent_orderId_createdAt_idx" ON "CodEvent"("orderId", "createdAt");

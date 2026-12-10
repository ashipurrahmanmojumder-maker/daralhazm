# DEPLOY-10B.1 Prisma schema reconciliation proposal

This is a review artifact outside `prisma/migrations`. It was derived by comparing all 14 historical SQL files, in order, with the Prisma 6.19.3 empty-to-datamodel SQL output. The catalog resulting from replay has yet to be measured. The original migration SQL is preserved.

The statements below enumerate the missing columns and their PostgreSQL types, nullability and defaults. They also specify the three tables, primary keys, membership enum, unique indexes, reset-code index and user foreign key. The historical `System_storeName_idx` disappears when its table is dropped. The historical changes to `HomePageContent.id` and `StoreSettings.deliveryEmirates` are already accounted for in the final SQL state. Existing shared primary keys and foreign-key actions showed no other static differences. Prisma-generated IDs and `@updatedAt` values remain Prisma-client responsibilities.

DEPLOY-10B.2 prepared [the forward migration](../prisma/migrations/20260108120000_reconcile_application_schema/migration.sql) with this SQL inside an explicit PostgreSQL transaction. It is **pending isolated rehearsal**. The migration adds three tables, 23 columns across seven existing tables, one enum, three primary keys, four indexes and one foreign key. Nullable fields remain nullable, and the non-null additions to existing tables use the Prisma defaults for any existing rows. There is no data backfill or destructive SQL.

The offline comparison of the historical files plus the correction against Prisma 6.19.3's schema-generated SQL matched 34 tables, 361 columns, 33 primary keys, 16 enums, 46 explicit indexes and 20 foreign keys. This is a static comparison and excludes non-Prisma objects, PostgreSQL replay behavior and live catalog introspection.

1. Rehearse exactly the original 14 files on the approved disposable target using a checkout pinned to `9241856`. The current migration directory contains 15 files and must not be used for that first replay. Capture the live Prisma diff against the reviewed schema and inspect catalog objects outside Prisma's representation.
2. Keep the `neon_auth` schema out of the comparison and correction. Review the historical table drops and cascade decisions separately. Confirm the missing objects or constraints do not already exist and compare the observed drift with this SQL.
3. Obtain explicit approval that identifies the **15th migration** on the already verified disposable endpoint. Use the reviewed files of this phase, confirm Prisma lists only `20260108120000_reconcile_application_schema` as pending, then apply and require clean migration status and an empty live schema diff. Compare checksums and verify the additions, constraints, indexes and defaults. Stop on failure and preserve the catalog and migration evidence.

```sql
CREATE TYPE "MembershipType" AS ENUM ('Mmbebr', 'VIP', 'PREMIUM', 'GOLD', 'PLATINUM');

ALTER TABLE "HomePageContent"
    ADD COLUMN "heroSlides" JSONB,
    ADD COLUMN "stats" JSONB,
    ADD COLUMN "testimonials" JSONB;

ALTER TABLE "AboutPageContent"
    ADD COLUMN "heroImage" TEXT,
    ADD COLUMN "storyImage" TEXT;

ALTER TABLE "ContactPageContent"
    ADD COLUMN "heroImage" TEXT,
    ADD COLUMN "mapEmbedUrl" TEXT DEFAULT '';

CREATE TABLE "FooterContent" (
    "id" TEXT NOT NULL DEFAULT 'FOOTER',
    "brandDesc" TEXT NOT NULL DEFAULT 'Dubai''s premier flower and gift delivery service.',
    "phone" TEXT NOT NULL DEFAULT '+971 4 123 4567',
    "email" TEXT NOT NULL DEFAULT 'info@miskblooming.ae',
    "address" TEXT NOT NULL DEFAULT 'Dubai Marina, Dubai, UAE',
    "facebook" TEXT DEFAULT 'https://facebook.com/miskblooming',
    "instagram" TEXT DEFAULT 'https://instagram.com/miskblooming',
    "twitter" TEXT DEFAULT 'https://twitter.com/miskblooming',
    "newsletterTitle" TEXT NOT NULL DEFAULT 'Stay in Bloom',
    "newsletterDesc" TEXT NOT NULL DEFAULT 'Subscribe to our newsletter for exclusive offers, seasonal collections, and flower care tips.',
    "copyrightText" TEXT NOT NULL DEFAULT 'Misk Blooming. Made in Dubai, UAE',
    "footerLinks" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FooterContent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MembershipCard" (
    "id" TEXT NOT NULL,
    "cardNumber" TEXT NOT NULL,
    "cardHolderName" TEXT NOT NULL,
    "expirationDate" TIMESTAMP(3) NOT NULL,
    "membershipType" "MembershipType" NOT NULL DEFAULT 'Mmbebr',
    "issueDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MembershipCard_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Order"
    ADD COLUMN "hasGiftCard" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "giftCardFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    ADD COLUMN "giftRecipient" TEXT,
    ADD COLUMN "giftSender" TEXT,
    ADD COLUMN "giftMessage" TEXT,
    ADD COLUMN "giftCardSize" TEXT,
    ADD COLUMN "giftCardTheme" TEXT;

ALTER TABLE "OrderItem"
    ADD COLUMN "size" TEXT,
    ADD COLUMN "color" TEXT;

ALTER TABLE "StoreSettings"
    ADD COLUMN "isGiftCardEnabled" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "giftCardFee" DECIMAL(10,2) NOT NULL DEFAULT 5.00,
    ADD COLUMN "privacyPolicy" TEXT,
    ADD COLUMN "cookiePolicy" TEXT,
    ADD COLUMN "termsConditions" TEXT,
    ADD COLUMN "shippingPolicy" TEXT;

ALTER TABLE "PasswordResetToken"
    ADD COLUMN "resetCode" TEXT;

CREATE TABLE "NewsletterSubscriber" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NewsletterSubscriber_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MembershipCard_cardNumber_key" ON "MembershipCard"("cardNumber");

CREATE UNIQUE INDEX "MembershipCard_userId_key" ON "MembershipCard"("userId");

CREATE INDEX "PasswordResetToken_resetCode_idx" ON "PasswordResetToken"("resetCode");

CREATE UNIQUE INDEX "NewsletterSubscriber_email_key" ON "NewsletterSubscriber"("email");

ALTER TABLE "MembershipCard" ADD CONSTRAINT "MembershipCard_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
```

Review the inherited `FooterContent` defaults for brand and contact accuracy before using them in application records. If a database already has populated tables or an older baseline, audit and plan backfills or existing-object reconciliation separately. After approval, rehearse the forward migration and require an empty schema diff before any shared-development apply. No SQL here was applied.

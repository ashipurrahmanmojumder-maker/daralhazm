-- Pending isolated rehearsal. Apply only with explicit approval.
BEGIN;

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

COMMIT;

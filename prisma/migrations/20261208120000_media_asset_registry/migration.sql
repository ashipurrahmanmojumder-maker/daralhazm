-- Review only. Keep outside prisma/migrations until separately approved.
-- Additive stage. Legacy galleries and URL placements are left untouched.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TYPE "MediaAssetStatus" AS ENUM ('ACTIVE', 'RETIRED', 'DELETED');

CREATE TABLE "MediaAsset" (
    "id" TEXT NOT NULL,
    "cloudName" TEXT NOT NULL,
    "providerAssetId" TEXT NOT NULL,
    "publicId" TEXT NOT NULL,
    "version" BIGINT NOT NULL,
    "secureUrl" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "bytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "altEn" VARCHAR(300),
    "altAr" VARCHAR(300),
    "status" "MediaAssetStatus" NOT NULL DEFAULT 'ACTIVE',
    "uploadedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MediaAsset_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "MediaAsset_cloudName_providerAssetId_key" UNIQUE ("cloudName", "providerAssetId"),
    CONSTRAINT "MediaAsset_cloudName_publicId_key" UNIQUE ("cloudName", "publicId"),
    CONSTRAINT "MediaAsset_development_scope_check" CHECK (
      "cloudName" = 'jirrofai'
      AND "publicId" ~ '^daralhazm/development/(products|categories|hero|promotions|branding|content|collections|gift-sets|hero-mobile|brand-story)/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      AND "providerAssetId" ~ '^[0-9a-f]{32}$'
    ),
    CONSTRAINT "MediaAsset_metadata_check" CHECK (
      "version" > 0 AND "width" > 0 AND "height" > 0 AND "bytes" BETWEEN 1 AND 4194304
      AND "sha256" ~ '^[0-9a-f]{64}$' AND "format" IN ('jpg', 'jpeg', 'png', 'webp')
      AND "secureUrl" = 'https://res.cloudinary.com/' || "cloudName" || '/image/upload/v'
        || "version"::TEXT || '/' || "publicId" || '.' || "format"
    ),
    CONSTRAINT "MediaAsset_uploadedById_fkey" FOREIGN KEY ("uploadedById")
      REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "MediaAsset_cloudName_sha256_idx" ON "MediaAsset" ("cloudName", "sha256");
CREATE INDEX "MediaAsset_uploadedById_idx" ON "MediaAsset" ("uploadedById");

ALTER TABLE "CloudinaryImage"
    ADD COLUMN "position" INTEGER,
    ADD COLUMN "altEn" VARCHAR(300),
    ADD COLUMN "altAr" VARCHAR(300),
    ADD COLUMN "mediaAssetId" TEXT,
    ADD CONSTRAINT "CloudinaryImage_position_check" CHECK (
      "position" IS NULL OR ("position" >= 0 AND "productId" IS NOT NULL)
    ),
    ADD CONSTRAINT "CloudinaryImage_productId_position_key" UNIQUE ("productId", "position") DEFERRABLE INITIALLY IMMEDIATE,
    ADD CONSTRAINT "CloudinaryImage_productId_id_key" UNIQUE ("productId", "id"),
    ADD CONSTRAINT "CloudinaryImage_mediaAssetId_fkey" FOREIGN KEY ("mediaAssetId")
      REFERENCES "MediaAsset" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Product"
    ADD COLUMN "featuredGalleryImageId" TEXT,
    ADD CONSTRAINT "Product_featuredGalleryImage_fkey" FOREIGN KEY ("id", "featuredGalleryImageId")
      REFERENCES "CloudinaryImage" ("productId", "id") DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "HeroSlide"
    ADD COLUMN "desktopMediaAssetId" TEXT REFERENCES "MediaAsset" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD COLUMN "mobileMediaAssetId" TEXT REFERENCES "MediaAsset" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Category"
    ADD COLUMN "mediaAssetId" TEXT REFERENCES "MediaAsset" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Collection"
    ADD COLUMN "mediaAssetId" TEXT REFERENCES "MediaAsset" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Promotion"
    ADD COLUMN "mediaAssetId" TEXT REFERENCES "MediaAsset" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "HomePageContent"
    ADD COLUMN "giftSetMediaAssetId" TEXT REFERENCES "MediaAsset" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AboutPageContent"
    ADD COLUMN "heroMediaAssetId" TEXT REFERENCES "MediaAsset" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD COLUMN "storyMediaAssetId" TEXT REFERENCES "MediaAsset" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ContactPageContent"
    ADD COLUMN "heroMediaAssetId" TEXT REFERENCES "MediaAsset" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StoreSettings"
    ADD COLUMN "logoMediaAssetId" TEXT REFERENCES "MediaAsset" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "CloudinaryImage_mediaAssetId_idx" ON "CloudinaryImage" ("mediaAssetId");
CREATE INDEX "Product_featuredGalleryImageId_idx" ON "Product" ("featuredGalleryImageId");
CREATE INDEX "HeroSlide_desktopMediaAssetId_idx" ON "HeroSlide" ("desktopMediaAssetId");
CREATE INDEX "HeroSlide_mobileMediaAssetId_idx" ON "HeroSlide" ("mobileMediaAssetId");
CREATE INDEX "Category_mediaAssetId_idx" ON "Category" ("mediaAssetId");
CREATE INDEX "Collection_mediaAssetId_idx" ON "Collection" ("mediaAssetId");
CREATE INDEX "Promotion_mediaAssetId_idx" ON "Promotion" ("mediaAssetId");
CREATE INDEX "HomePageContent_giftSetMediaAssetId_idx" ON "HomePageContent" ("giftSetMediaAssetId");
CREATE INDEX "AboutPageContent_heroMediaAssetId_idx" ON "AboutPageContent" ("heroMediaAssetId");
CREATE INDEX "AboutPageContent_storyMediaAssetId_idx" ON "AboutPageContent" ("storyMediaAssetId");
CREATE INDEX "ContactPageContent_heroMediaAssetId_idx" ON "ContactPageContent" ("heroMediaAssetId");
CREATE INDEX "StoreSettings_logoMediaAssetId_idx" ON "StoreSettings" ("logoMediaAssetId");

COMMIT;

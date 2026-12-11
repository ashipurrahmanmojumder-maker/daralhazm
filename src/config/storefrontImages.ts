export interface StorefrontImageAsset {
  src: string;
  fallbackSrc: string;
  width: number;
  height: number;
  purpose: string;
}

const imageAsset = (
  src: string,
  fallbackSrc: string,
  width: number,
  height: number,
  purpose: string
): StorefrontImageAsset => ({ src, fallbackSrc, width, height, purpose });

export const storefrontImages = {
  hero: {
    desktop: imageAsset(
      "/images/hero/hero-desktop.webp",
      "/images/hero/hero-desktop-placeholder.svg",
      1536,
      1024,
      "Desktop perfume campaign photography"
    ),
    mobile: imageAsset(
      "/images/hero/hero-mobile.webp",
      "/images/hero/hero-mobile-placeholder.svg",
      1080,
      1440,
      "Portrait mobile perfume campaign photography"
    ),
  },
  products: {
    directory: "/images/products",
    extension: "webp",
    width: 840,
    height: 1050,
    fallbackSrc: "/images/perfume-editorial.svg",
    purpose: "Product photograph named after the product slug",
  },
  categories: {
    perfumes: imageAsset(
      "/images/categories/perfumes-study.webp",
      "/images/perfume-editorial.svg",
      640,
      704,
      "Perfume category still life"
    ),
    oudAttar: imageAsset(
      "/images/categories/oud-attar.webp",
      "/images/oud-bottle.svg",
      640,
      704,
      "Oud and attar category still life"
    ),
    bakhoor: imageAsset(
      "/images/categories/bakhoor-study.webp",
      "/images/bakhoor.svg",
      640,
      704,
      "Bakhoor category still life"
    ),
    giftSets: imageAsset(
      "/images/categories/gift-sets.webp",
      "/images/gift-set.svg",
      640,
      704,
      "Luxury gift set still life"
    ),
  },
  collections: {
    signature: imageAsset(
      "/images/collections/signature-collection.webp",
      "/images/perfume-gold.svg",
      1600,
      1200,
      "Signature fragrance collection campaign"
    ),
  },
  editorial: {
    brandStory: imageAsset(
      "/images/editorial/fragrance-craft.webp",
      "/images/oud-bottle.svg",
      1200,
      800,
      "Arabian fragrance craft editorial still life"
    ),
  },
} as const;

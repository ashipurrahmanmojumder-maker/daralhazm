export const seoCollections = {
  perfumes: { en: ["Perfumes", "Browse the DAR AL-HAZM perfume collection by scent and fragrance family."], ar: ["العطور", "تصفّح مجموعة عطور دار الحزم بحسب الرائحة والعائلة العطرية."] },
  "oud-attar": { en: ["Oud & Attar", "Explore oud fragrances and traditional perfume oils by DAR AL-HAZM."], ar: ["العود والزيوت العطرية", "اكتشف عطور العود والزيوت العطرية التقليدية من دار الحزم."] },
  bakhoor: { en: ["Bakhoor", "Explore the DAR AL-HAZM bakhoor collection for scenting your space."], ar: ["البخور", "تصفّح مجموعة بخور دار الحزم لتعطير المكان."] },
  "gift-sets": { en: ["Luxury Gift Sets", "Discover fragrance gift sets from DAR AL-HAZM."], ar: ["مجموعات هدايا فاخرة", "اكتشف مجموعات هدايا العطور من دار الحزم."] },
} as const;

export function isCollectionKey(key: string): key is keyof typeof seoCollections {
  return Object.hasOwn(seoCollections, key);
}

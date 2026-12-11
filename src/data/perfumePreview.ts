import "server-only";
import type { Product } from "@/src/types";
import { storefrontImages } from "@/src/config/storefrontImages";

type PreviewProduct = Product & {
  concentration: string;
  size: string;
};

export const perfumeCategories = [
  { name: "Perfumes", href: "/products?category=perfumes", image: storefrontImages.categories.perfumes },
  { name: "Oud & Attar", href: "/products?category=oud-attar", image: storefrontImages.categories.oudAttar },
  { name: "Bakhoor", href: "/products?category=bakhoor", image: storefrontImages.categories.bakhoor },
  { name: "Luxury Gift Sets", href: "/products?category=gift-sets", image: storefrontImages.categories.giftSets },
] as const;

export const fragranceFamilies = [
  { name: "Woody", note: "Cedar · Sandalwood · Vetiver" },
  { name: "Oriental", note: "Amber · Spices · Resin" },
  { name: "Floral", note: "Rose · Jasmine · Neroli" },
  { name: "Fresh", note: "Citrus · Bergamot · Marine" },
  { name: "Amber", note: "Warm · Resinous · Golden" },
  { name: "Musk", note: "Soft · Powdery · Intimate" },
] as const;

export const previewProducts: PreviewProduct[] = [
  {
    id: "preview-1", name: "Al Noor Eau de Parfum", slug: "al-noor-preview",
    description: "A fictional development preview fragrance.", shortDescription: "Bright citrus, warm amber and smooth sandalwood.",
    price: 420, compareAtPrice: 480, featuredImage: 0,
    images: [
      { url: "/images/perfume-editorial.svg", publicId: "preview-1", altEn: "Green glass bottle on a stone plinth" },
      { url: "/images/products/al-noor-preview-detail.webp", publicId: "preview-1-detail", altEn: "Close-up of the green glass bottle and brass cap" },
    ],
    category: "Eau de Parfum", subcategory: "Unisex", tags: ["Woody", "Amber"],
    quantity: 12, featured: true, status: "active", Review: [], sku: "PREVIEW-NOOR",
    concentration: "Eau de Parfum", size: "50 ml",
    hasVariants: true, selectedVariants: {},
  },
  {
    id: "preview-2", name: "Sadeem Oud", slug: "sadeem-oud-preview",
    description: "A fictional development preview fragrance.", shortDescription: "Dark oud, rose and precious resins.",
    price: 680, featuredImage: 0,
    images: [{ url: "/images/oud-bottle.svg", publicId: "preview-2" }],
    category: "Oud", subcategory: "Unisex", tags: ["Oud", "Oriental"],
    quantity: 8, featured: true, status: "active", Review: [], sku: "PREVIEW-SADEEM",
    concentration: "Oud Eau de Parfum", size: "50 ml",
    hasVariants: true, selectedVariants: {},
  },
  {
    id: "preview-3", name: "Silk Musk", slug: "silk-musk-preview",
    description: "A fictional development preview fragrance.", shortDescription: "White musk, iris and soft woods.",
    price: 360, featuredImage: 0,
    images: [{ url: "/images/perfume-white.svg", publicId: "preview-3" }],
    category: "Eau de Parfum", subcategory: "Unisex", tags: ["Musk", "Floral"],
    quantity: 15, featured: true, status: "active", Review: [], sku: "PREVIEW-SILK",
    concentration: "Eau de Parfum", size: "50 ml",
    hasVariants: true, selectedVariants: {},
  },
  {
    id: "preview-4", name: "Layali Amber", slug: "layali-amber-preview",
    description: "A fictional development preview fragrance.", shortDescription: "Amber, saffron and vanilla woods.",
    price: 510, featuredImage: 0,
    images: [{ url: "/images/perfume-gold.svg", publicId: "preview-4" }],
    category: "Extrait de Parfum", subcategory: "Unisex", tags: ["Amber", "Oriental"],
    quantity: 10, featured: true, status: "active", Review: [], sku: "PREVIEW-LAYALI",
    concentration: "Extrait de Parfum", size: "50 ml",
    hasVariants: true, selectedVariants: {},
  },
  {
    id: "preview-5", name: "Atlas Wood", slug: "atlas-wood-preview",
    description: "A fictional development preview fragrance.", shortDescription: "Cedar, vetiver and mineral freshness.",
    price: 390, featuredImage: 0,
    images: [{ url: "/images/perfume-editorial.svg", publicId: "preview-5" }],
    category: "Eau de Parfum", subcategory: "Men", tags: ["Woody", "Fresh"],
    quantity: 14, featured: false, status: "active", Review: [], sku: "PREVIEW-ATLAS",
    concentration: "Eau de Parfum", size: "50 ml",
    hasVariants: true, selectedVariants: {},
  },
  {
    id: "preview-6", name: "Jasmine Veil", slug: "jasmine-veil-preview",
    description: "A fictional development preview fragrance.", shortDescription: "Jasmine, neroli and sunlit musk.",
    price: 445, featuredImage: 0,
    images: [{ url: "/images/perfume-white.svg", publicId: "preview-6" }],
    category: "Eau de Parfum", subcategory: "Women", tags: ["Floral", "Musk"],
    quantity: 9, featured: false, status: "active", Review: [], sku: "PREVIEW-JASMINE",
    concentration: "Eau de Parfum", size: "50 ml",
    hasVariants: true, selectedVariants: {},
  },
  {
    id: "preview-7", name: "Dahab Concentrate", slug: "dahab-concentrate-preview",
    description: "A fictional development preview fragrance.", shortDescription: "Golden amber, oud and saffron.",
    price: 760, featuredImage: 0,
    images: [{ url: "/images/perfume-gold.svg", publicId: "preview-7" }],
    category: "Attar", subcategory: "Unisex", tags: ["Amber", "Oud"],
    quantity: 6, featured: false, status: "active", Review: [], sku: "PREVIEW-DAHAB",
    concentration: "Attar", size: "12 ml",
    hasVariants: true, selectedVariants: {},
  },
  {
    id: "preview-8", name: "Green Scent", slug: "green-scent-preview",
    description: "A fictional development preview fragrance.", shortDescription: "Bergamot, green tea and cedar.",
    price: 335, featuredImage: 0,
    images: [{ url: "/images/perfume-editorial.svg", publicId: "preview-8" }],
    category: "Eau de Parfum", subcategory: "Unisex", tags: ["Fresh", "Woody"],
    quantity: 18, featured: false, status: "active", Review: [], sku: "PREVIEW-GREEN",
    concentration: "Eau de Parfum", size: "50 ml",
    hasVariants: true, selectedVariants: {},
  },
  {
    id: "preview-9", name: "Bakhoor Ma'aali", slug: "bakhoor-maali-preview",
    description: "A fictional development preview bakhoor.", shortDescription: "Aromatic woods and resin in a luxury set.",
    price: 295, featuredImage: 0,
    images: [{ url: "/images/bakhoor.svg", publicId: "preview-9" }],
    category: "Bakhoor", subcategory: "Home Fragrance", tags: ["Woody", "Amber"],
    quantity: 20, featured: false, status: "active", Review: [], sku: "PREVIEW-MAALI",
    concentration: "Bakhoor", size: "60 g",
    hasVariants: true, selectedVariants: {},
  },
  {
    id: "preview-10", name: "The Heritage Discovery Set", slug: "heritage-discovery-preview",
    description: "A fictional development preview discovery set.", shortDescription: "An edit of woody, floral and amber compositions.",
    price: 325, featuredImage: 0,
    images: [{ url: "/images/gift-set.svg", publicId: "preview-10" }],
    category: "Discovery Set", subcategory: "Gift Set", tags: ["Discovery", "Gift"],
    quantity: 11, featured: true, status: "active", Review: [], sku: "PREVIEW-HERITAGE",
    concentration: "Discovery Set", size: "5 × 2 ml",
    hasVariants: false, selectedVariants: {},
  },
];

import "server-only";

import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Product } from "@/src/types";
import {
  storefrontImages,
  type StorefrontImageAsset,
} from "@/src/config/storefrontImages";

export interface ResolvedStorefrontImage {
  src: string;
  isFallback: boolean;
}

function resolveLocalImage(src: string, fallbackSrc: string): ResolvedStorefrontImage {
  const publicFile = join(process.cwd(), "public", ...src.split("/").filter(Boolean));
  const exists = existsSync(publicFile);

  return {
    src: exists ? src : fallbackSrc,
    isFallback: !exists,
  };
}

export function resolveStorefrontImage(
  asset: StorefrontImageAsset
): ResolvedStorefrontImage {
  return resolveLocalImage(asset.src, asset.fallbackSrc);
}

export function resolvePreviewProductImages<T extends Product>(products: T[]): T[] {
  return products.map((product) => {
    const safeSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(product.slug)
      ? product.slug
      : "";
    const productImage = safeSlug
      ? `${storefrontImages.products.directory}/${safeSlug}.${storefrontImages.products.extension}`
      : "";
    const productFile = productImage
      ? join(process.cwd(), "public", ...productImage.split("/").filter(Boolean))
      : "";
    const fallbackSrc =
      product.images[product.featuredImage]?.url ??
      storefrontImages.products.fallbackSrc;
    const src = productFile && existsSync(productFile) ? productImage : fallbackSrc;

    return {
      ...product,
      images: product.images.map((image, index) =>
        index === product.featuredImage ? { ...image, url: src } : image
      ),
    };
  });
}

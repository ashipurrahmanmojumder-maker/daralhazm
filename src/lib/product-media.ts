export const maxProductImages = 10;

type ImageReference = { publicId: string; url: string };

export function productImageAlt(image: { altEn?: string | null; altAr?: string | null }, locale: "en" | "ar", fallback: string) {
  return (locale === "ar" ? image.altAr?.trim() || image.altEn?.trim() : image.altEn?.trim()) || fallback;
}

export function productGalleryError(images: readonly ImageReference[], featuredImage?: number) {
  if (!images.length || images.length > maxProductImages) {
    return `Choose 1 to ${maxProductImages} product images.`;
  }
  if (new Set(images.map(image => image.publicId.trim())).size !== images.length ||
      new Set(images.map(image => image.url.trim())).size !== images.length) {
    return "Remove duplicate product images.";
  }
  if (featuredImage !== undefined &&
      (!Number.isInteger(featuredImage) || featuredImage < 0 || featuredImage >= images.length)) {
    return "Choose a featured image from the gallery.";
  }
}

export function moveProductImage<T>(images: readonly T[], from: number, to: number, featuredIndex: number) {
  const reordered = [...images];
  const [image] = reordered.splice(from, 1);
  reordered.splice(to, 0, image);
  return { images: reordered, featuredIndex: reordered.indexOf(images[featuredIndex]) };
}

export function replaceProductImage<T extends ImageReference>(images: readonly T[], publicId: string, replacement: T) {
  if (images.some(image => image.publicId === replacement.publicId || image.url === replacement.url)) return images;
  if (!images.some(image => image.publicId === publicId)) return images;
  return images.map(image => image.publicId === publicId ? replacement : image);
}

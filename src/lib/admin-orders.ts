export function customerName(person: { firstName?: string | null; lastName?: string | null }) {
  return [person.firstName, person.lastName].map(part => part?.trim()).filter(Boolean).join(" ");
}

export const orderReference = (id: string) => "#" + id.slice(-6).toUpperCase();

export const orderPageSize = 10;

// Escape LIKE metacharacters so a search for e.g. "_" is literal.
export function orderSearchTerms(value: string) {
  const query = value.trim().replace(/^#/, "").trim();
  if (value.length > 120) throw new Error("Order search is too long");
  return query ? query.split(/\s+/).map(word => word.replace(/[\\%_]/g, "\\$&")) : [];
}

export function orderDate(value: string | number) {
  const date = new Date(typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dubai",
  });
}

export function aed(value: number) {
  return "AED " + value.toLocaleString("en-AE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Only these files ship with the app. Never resolve an arbitrary database path as a local request.
const localPhotos = new Set([
  "/images/products/al-noor-preview-detail.webp",
  "/images/products/al-noor-preview.webp",
  "/images/products/atlas-wood-preview.webp",
  "/images/products/bakhoor-maali-preview.webp",
  "/images/products/dahab-concentrate-preview.webp",
  "/images/products/green-scent-preview.webp",
  "/images/products/heritage-discovery-preview.webp",
  "/images/products/jasmine-veil-preview.webp",
  "/images/products/layali-amber-preview.webp",
  "/images/products/sadeem-oud-preview.webp",
  "/images/products/silk-musk-preview.webp",
]);

function trustedPhoto(url: string) {
  if (typeof url !== "string") return false;
  if (localPhotos.has(url)) return true;

  // Check the original path before a browser can normalize dot segments out of /image/upload/.
  const upload = /^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/([^?#]+)(?:\?[^#]*)?$/.exec(url);
  if (!upload || /[\s\\\p{Cc}]/u.test(url)) return false;
  try {
    return upload[1].split("/").every(part => {
      const decoded = decodeURIComponent(part);
      return decoded !== "" && decoded !== "." && decoded !== ".." &&
        !/[/\\%?#\p{Cc}]|\.svgz?$/iu.test(decoded);
    });
  } catch {
    return false;
  }
}

export type ProductGallery = { featuredImage: number; images?: { url: string }[] };

export function orderThumbnail(product: ProductGallery, failed: readonly string[] = []) {
  const images = product.images ?? [];
  for (const image of [images[product.featuredImage], ...images]) {
    if (image && !failed.includes(image.url) && trustedPhoto(image.url)) {
      return image.url;
    }
  }
  return null;
}

export function cancellationAllowed(reason: string, legacy: boolean, verified: boolean) {
  const length = reason.trim().length;
  return length >= 3 && length <= 240 && (!legacy || verified);
}

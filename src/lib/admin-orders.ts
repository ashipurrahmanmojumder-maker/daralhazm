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

type Gallery = { featuredImage: number; images?: { url: string }[] };
export function orderThumbnail(product: Gallery) {
  const images = product.images ?? [];
  for (const image of [images[product.featuredImage], ...images]) {
    if (image && /^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/[^\s\\]+$/.test(image.url)) {
      return image.url;
    }
  }
  return null;
}

export function cancellationAllowed(reason: string, legacy: boolean, verified: boolean) {
  const length = reason.trim().length;
  return length >= 3 && length <= 240 && (!legacy || verified);
}

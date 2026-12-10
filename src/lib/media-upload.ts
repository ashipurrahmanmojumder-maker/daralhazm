export const maxMediaBytes = 4 * 1024 * 1024;
export const mediaTypes = ["image/jpeg", "image/png", "image/webp"] as const;
export const mediaPurposes = ["products", "categories", "hero", "promotions", "branding", "content"] as const;
export type MediaPurpose = (typeof mediaPurposes)[number];

export function isMediaPurpose(value: unknown): value is MediaPurpose {
  return mediaPurposes.some(purpose => purpose === value);
}

export function isDevelopmentMediaId(value: unknown, purpose: MediaPurpose) {
  if (typeof value !== "string") return false;
  const prefix = `daralhazm/development/${purpose}/`;
  return value.startsWith(prefix) &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value.slice(prefix.length));
}

export function matchesImageHeader(type: string, bytes: Uint8Array) {
  const header = (...expected: number[]) => expected.every((value, index) => bytes[index] === value);
  if (type === "image/jpeg") return header(0xff, 0xd8, 0xff);
  if (type === "image/png") return header(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  return type === "image/webp" && header(0x52, 0x49, 0x46, 0x46) &&
    [0x57, 0x45, 0x42, 0x50].every((value, index) => bytes[index + 8] === value);
}

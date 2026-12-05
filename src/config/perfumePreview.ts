import "server-only";

export const PERFUME_PREVIEW_ENABLED =
  process.env.NODE_ENV === "development" &&
  process.env.NEXT_PUBLIC_PERFUME_PREVIEW === "true";

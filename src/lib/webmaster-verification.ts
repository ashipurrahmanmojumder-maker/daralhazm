import type { Metadata } from "next";

export function webmasterVerification(): Metadata["verification"] {
  if (process.env.NODE_ENV !== "production" || process.env.VERCEL_ENV !== "production" ||
      process.env.WEBMASTER_VERIFICATION_ENABLED !== "true") return undefined;
  const google = process.env.GOOGLE_SITE_VERIFICATION;
  const bing = process.env.BING_SITE_VERIFICATION;
  return {
    ...(/^[A-Za-z0-9_-]{10,200}$/.test(google ?? "") && { google }),
    ...(/^[A-Fa-f0-9]{32}$/.test(bing ?? "") && bing && { other: { "msvalidate.01": bing } }),
  };
}

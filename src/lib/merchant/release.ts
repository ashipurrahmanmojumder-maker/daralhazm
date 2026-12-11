import { indexingOrigin } from "@/src/i18n/indexing";
import type { MerchantApproval } from "./feed";

type CatalogRelease = {
  taxInclusivePricingVerified: boolean;
  uaeShippingAndReturnsVerified: boolean;
  offers: Readonly<Record<string, MerchantApproval>>;
};

// Populate only after the approved catalog, checkout pricing and policy review.
export const merchantRelease: CatalogRelease = {
  taxInclusivePricingVerified: false,
  uaeShippingAndReturnsVerified: false,
  offers: {},
};

export function merchantFeedOrigin(filename: string, release: CatalogRelease) {
  // Arabic landing pages still use English product copy and are excluded from indexing.
  if (filename !== "en.xml" || process.env.MERCHANT_FEED_ENABLED !== "true" ||
      !release.taxInclusivePricingVerified || !release.uaeShippingAndReturnsVerified ||
      Object.keys(release.offers).length === 0) return null;
  return indexingOrigin();
}

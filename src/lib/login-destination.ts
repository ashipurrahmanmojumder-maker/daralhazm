const dashboardPath = /^\/dashboard(?:\/(?:category|coupons|customers|hero|membership|promotions|themes|products(?:\/add)?|orders(?:\/[^/]+)?|sales(?:\/invoice\/[^/]+)?|settings(?:\/(?:admins|appearance|general|payments))?))?\/?$/;
const storefrontPath = /^\/(?:about|account\/(?:orders|settings)|cart|checkout(?:\/success)?|contact|cookies|delivery|occasions|privacy|products(?:\/[^/]+)?|terms|track-order|wishlist)?\/?$/;

export function loginDestination(role: string, callbackUrl: unknown) {
  const fallback = role === "ADMIN" ? "/dashboard" : "/account/settings";
  if (typeof callbackUrl !== "string" || !callbackUrl.startsWith("/") || callbackUrl.startsWith("//")) return fallback;
  if (/[\\\u0000-\u0020\u007f]/.test(callbackUrl)) return fallback;

  const localOrigin = "https://local.invalid";
  const target = new URL(callbackUrl, localOrigin);
  if (target.origin !== localOrigin || /%(?:2f|5c|25|0[0-9a-f]|1[0-9a-f]|7f)/i.test(target.pathname)) return fallback;
  if (!storefrontPath.test(target.pathname) && !(role === "ADMIN" && dashboardPath.test(target.pathname))) return fallback;
  return target.pathname + target.search + target.hash;
}

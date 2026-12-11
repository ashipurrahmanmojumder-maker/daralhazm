import { NextRequest } from "next/server";
import { middleware } from "../../src/middleware";
import { catalogMeasurement, languagePath, marketPrice } from "@/src/i18n/locale";
import { routeLocale } from "@/src/i18n/server";
import { translator } from "@/src/i18n/messages";

test("Arabic routes retain their route identity with UTM parameters despite stale preference", () => {
  const response = middleware(new NextRequest("http://localhost:3487/ar/products?utm_source=review&price=100-300&sort=price-low", { headers: { cookie: "storefront-language=en", "x-storefront-locale": "en" } }));
  expect(response.headers.get("x-middleware-request-x-storefront-path")).toBe("/products");
  expect(response.headers.get("x-middleware-request-x-storefront-locale")).toBeNull();
  expect(response.headers.get("x-middleware-rewrite")).toBeNull();
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.cookies.get("storefront-language")?.value).toBe("ar");
});

test.each(["/api/graphql", "/api/webhook", "/api/payment-intent", "/dashboard/orders", "/ar/api/graphql", "/ar/dashboard/orders"])(
  "%s is never locale-rewritten, even with a spoofed header",
  (path) => {
    const response = middleware(new NextRequest("http://localhost:3487" + path, {
      headers: { "x-storefront-locale": "ar", cookie: "storefront-language=ar" },
    }));
    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
    expect(response.headers.get("x-middleware-request-x-storefront-locale")).toBeNull();
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  },
);

test("English selection restores the canonical URL and saves the preference", () => {
  const response = middleware(new NextRequest("http://localhost:3487/en/products?search=oud", {
    headers: { cookie: "storefront-language=ar" },
  }));
  expect(response.headers.get("location")).toBe("http://localhost:3487/products?search=oud");
  expect(response.cookies.get("storefront-language")?.value).toBe("en");
});

test("locale URLs retain anchors and exclude trusted non-storefront links", () => {
  expect(languagePath("ar", "/track-order?orderId=fixture#status")).toBe("/ar/track-order?orderId=fixture#status");
  expect(languagePath("ar", "/dashboard")).toBe("/dashboard");
  expect(languagePath("ar", "//external.invalid")).toBe("//external.invalid");
});

test("fallback preserves authored product content and amounts stay in AED", () => {
  expect(translator("ar")("Shopping bag")).toBe("حقيبة التسوّق");
  expect(translator("ar")("Original product name")).toBe("Original product name");
  expect(marketPrice(156.75, "en")).toContain("156.75");
  expect(marketPrice(156.75, "ar")).toContain("AED");
});

test("Arabic measurements localize known units and preserve authored options", () => {
  expect(catalogMeasurement("50 ml", "ar")).toMatch(/\u00a0مل$/);
  expect(catalogMeasurement("5 × 2 ml", "ar")).toMatch(/×.+مل$/);
  expect(catalogMeasurement("60 g", "ar")).toMatch(/\u00a0غ$/);
  expect(catalogMeasurement("50 ml", "en")).toBe("50 ml");
  expect(catalogMeasurement("Collector edition", "ar")).toBe("Collector edition");
});

test("homepage terminology is native Arabic including every fragrance family", () => {
  const t = translator("ar");
  expect(t("The art of Arabian scent")).toBe("فن العطور العربية");
  expect(t("Explore fragrances")).toBe("اكتشف العطور");
  expect(t("Oud & Attar")).toBe("العود والزيوت العطرية");
  expect(t("Luxury Gift Sets")).toBe("مجموعات هدايا فاخرة");
  expect(["Woody", "Oriental", "Floral", "Fresh", "Amber", "Musk"].map(t))
    .toEqual(["خشبية", "شرقية", "زهرية", "منعشة", "عنبرية", "مسكية"]);
});

test("the route segment is the only source of initial locale", async () => {
  await expect(routeLocale(Promise.resolve({ locale: "ar" }))).resolves.toBe("ar");
  await expect(routeLocale(Promise.resolve({ locale: "en" }))).resolves.toBe("en");
  await expect(routeLocale(Promise.resolve({ locale: "fr" }))).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
});

test("canonical English home ignores an Arabic preference but Arabic payment returns retain it", () => {
  const headers = { cookie: "storefront-language=ar", "x-storefront-locale": "ar" };
  const home = middleware(new NextRequest("http://localhost:3487/?utm_source=qa", { headers }));
  expect(home.headers.get("location")).toBeNull();
  expect(home.headers.get("x-middleware-request-x-storefront-path")).toBe("/");
  expect(home.headers.get("x-middleware-request-x-storefront-locale")).toBeNull();
  const success = middleware(new NextRequest("http://localhost:3487/checkout/success?orderId=fixture", { headers }));
  expect(success.headers.get("location")).toBe("http://localhost:3487/ar/checkout/success?orderId=fixture");
});

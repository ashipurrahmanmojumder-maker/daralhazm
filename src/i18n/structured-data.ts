export const organizationName = "DAR AL-HAZM PERFUME";

export function storefrontGraph(origin: string) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": origin + "/#organization", name: organizationName, url: origin + "/" },
      { "@type": "WebSite", "@id": origin + "/#website", name: organizationName, url: origin + "/",
        inLanguage: ["en-AE", "ar-AE"], publisher: { "@id": origin + "/#organization" } },
    ],
  };
}

export function productGraph(origin: string, slug: string, product: {
  name: string; shortDescription: string; price: number; quantity: number; images: { url: string }[];
  status?: string;
}) {
  if (product.status !== "active" || slug.toLowerCase().endsWith("-preview")) return null;
  const image = product.images.flatMap(({ url }) => {
    if (url.startsWith("//") || url.includes("\\") ||
        (!url.startsWith("/") && !URL.canParse(url)) || !URL.canParse(url, origin)) return [];
    const parsed = new URL(url, origin);
    return parsed.protocol === "https:" && !parsed.username && !parsed.password ? [parsed.href] : [];
  });
  const url = new URL("/products/" + encodeURIComponent(slug), origin).href;
  const breadcrumbs = {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: origin + "/" },
      { "@type": "ListItem", position: 2, name: "Fragrances", item: origin + "/products" },
      { "@type": "ListItem", position: 3, name: product.name, item: url },
    ],
  };
  const graph: object[] = [breadcrumbs];
  if (image.length && Number.isFinite(product.price) && product.price > 0) {
    const description = product.shortDescription.trim();
    graph.push({
      "@type": "Product", name: product.name, url, image,
      ...(description && !/[<&]/.test(description) && { description }),
      offers: { "@type": "Offer", price: product.price, priceCurrency: "AED", url,
        availability: product.quantity > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

export function serializeJsonLd(data: object) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

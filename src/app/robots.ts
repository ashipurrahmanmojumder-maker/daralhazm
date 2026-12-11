import type { MetadataRoute } from "next";
import { indexingOrigin } from "../i18n/indexing";

export default function robots(): MetadataRoute.Robots {
  const origin = indexingOrigin();
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: "/api/" },
      ...(origin ? [{
        userAgent: ["Googlebot", "Bingbot", "OAI-SearchBot", "Claude-SearchBot", "Applebot"],
        allow: "/",
        disallow: "/api/",
      }] : []),
      {
        userAgent: ["GPTBot", "Google-Extended", "ClaudeBot", "Applebot-Extended"],
        disallow: "/",
      },
    ],
    ...(origin && { sitemap: new URL("/sitemap.xml", origin).href }),
  };
}

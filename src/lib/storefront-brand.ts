import "server-only";
import { cache } from "react";
import { prisma } from "./db";
import { isPlaceholderDatabase } from "./environment";
import { readOptionalStorefrontContent } from "./storefront-read";

export const storefrontBrand = cache(() => isPlaceholderDatabase() ? null :
  readOptionalStorefrontContent("metadata", () => prisma.storeSettings.findFirst({
    select: { logoUrl: true, storeName: true },
  })));

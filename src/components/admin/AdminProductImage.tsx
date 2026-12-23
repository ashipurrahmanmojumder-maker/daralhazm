"use client";

import { useState } from "react";
import Image from "next/image";
import { Package } from "lucide-react";
import { orderThumbnail, type ProductGallery } from "@/src/lib/admin-orders";
import cloudinaryLoader from "@/src/lib/imageLoader";

export default function AdminProductImage({ product, size }: { product: ProductGallery; size: number }) {
  const [failed, setFailed] = useState<string[]>([]);
  const src = orderThumbnail(product, failed);
  if (!src) {
    return (
      <span className="absolute inset-0 flex items-center justify-center text-muted-foreground">
        <Package className="h-7 w-7" aria-label="No photo available" />
      </span>
    );
  }

  const local = src.startsWith("/");
  return (
    <Image
      key={src}
      src={src}
      alt=""
      width={size}
      height={size}
      className="absolute inset-0 h-full w-full object-contain"
      unoptimized={local}
      loader={local ? undefined : cloudinaryLoader}
      onError={() => setFailed(previous => [...previous, src])}
    />
  );
}

import type { ImageLoaderProps } from "next/image";

export default function cloudinaryLoader({ src, width, quality }: ImageLoaderProps) {
  return src.replace(
    /^(https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/)/,
    `$1f_auto,c_limit,w_${width},q_${quality ?? "auto"}/`,
  );
}

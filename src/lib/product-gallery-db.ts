import type { Prisma } from "@prisma/client";
import { isDevelopmentMediaId } from "./media-upload";

export const productImageOrder = [
  { position: { sort: "asc", nulls: "last" } },
  { id: "asc" },
] satisfies Prisma.CloudinaryImageOrderByWithRelationInput[];

export type GalleryInput = { url: string; publicId: string; altEn?: string | null; altAr?: string | null };
type ExistingImage = { id: string; url: string; publicId: string; mediaAssetId: string | null };

export async function saveProductGallery(
  tx: Prisma.TransactionClient,
  productId: string,
  images: GalleryInput[],
  existing: ExistingImage[],
  featuredIndex: number,
) {
  const prior = new Map(existing.map(image => [image.publicId, image]));
  const assets = await tx.mediaAsset.findMany({
    where: { cloudName: "jirrofai", status: "ACTIVE", publicId: { in: images.map(i => i.publicId) } },
    select: { id: true, publicId: true, secureUrl: true },
  });
  const byPublicId = new Map(assets.map(asset => [asset.publicId, asset]));
  await tx.$executeRaw`SET CONSTRAINTS "CloudinaryImage_productId_position_key" DEFERRED`;
  const saved = [];
  for (const [position, image] of images.entries()) {
    const old = prior.get(image.publicId);
    const approved = byPublicId.get(image.publicId);
    const managed = approved && approved.secureUrl === image.url && isDevelopmentMediaId(image.publicId, "products");
    const legacy = old && old.url === image.url && !old.mediaAssetId && !isDevelopmentMediaId(image.publicId, "products");
    if (!managed && !legacy) throw new Error("Choose a registered product image from the development media library.");
    const data = {
      position, url: image.url, publicId: image.publicId,
      altEn: image.altEn?.trim() || null, altAr: image.altAr?.trim() || null,
      mediaAssetId: managed ? approved.id : null,
    };
    if ((data.altEn?.length ?? 0) > 300 || (data.altAr?.length ?? 0) > 300) {
      throw new Error("Image alternative text must be at most 300 characters per language.");
    }
    const row = old
      ? await tx.cloudinaryImage.update({ where: { id: old.id }, data, select: { id: true } })
      : await tx.cloudinaryImage.create({ data: { ...data, productId }, select: { id: true } });
    saved.push(row.id);
  }
  await tx.product.update({
    where: { id: productId },
    data: { featuredImage: featuredIndex, featuredGalleryImageId: saved[featuredIndex] },
  });
  await tx.cloudinaryImage.deleteMany({ where: { productId, id: { notIn: saved } } });
}

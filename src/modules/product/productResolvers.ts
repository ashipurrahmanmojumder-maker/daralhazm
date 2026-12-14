import { randomUUID } from "node:crypto";
import { GraphQLError } from "graphql";
import { prisma } from "@/src/lib/db";
import { isAdmin, validateAdmin } from "@/src/lib/isAdmin";
import { catalogKeys, invalidateProducts, readCatalog } from "@/src/lib/catalog-cache";
import { productGalleryError } from "@/src/lib/product-media";
import { productImageOrder, saveProductGallery, type GalleryInput } from "@/src/lib/product-gallery-db";
interface CreateProductInput {
  id?: string | null;
  name: string;
  slug: string;
  description: string;
  shortDescription: string;
  category: string;
  subcategory: string;
  tags: string[];
  price: number;
  compareAtPrice: number;
  costPerItem: number;
  sku?: string;
  barcode?: string;
  trackQuantity: boolean;
  quantity: number;
  lowStockThreshold: number;
  requiresShipping: boolean;
  featuredImage: number;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string[];
  status: "draft" | "active" | "archived";
  featured: boolean;
  deliveryZones: string[];
  deliveryTime: string;
  freeDeliveryThreshold: number;
  giftWrapping: boolean;
  personalization: boolean;
  careInstructions?: string;
  occasions: string[];
  images: GalleryInput[];
  dimensions?: {
    weight: number;
    length: number;
    width: number;
    height: number;
  };
  variantOptions?: { name: string; values: string[] }[];
  hasVariants: boolean;
}
interface CreateProductArgs {
  data: CreateProductInput;
}

export const ProductResolvers = {
  Query: {
    adminProducts: async (_: unknown, __: unknown, context: { userId: string | null }) => {
      await validateAdmin(context.userId);
      return prisma.product.findMany({ include: { images: { orderBy: productImageOrder } } });
    },
    adminProductBySlug: async (_: unknown, { slug }: { slug: string }, context: { userId: string | null }) => {
      await validateAdmin(context.userId);
      return prisma.product.findUnique({
        where: { slug },
        include: { images: { orderBy: productImageOrder }, dimensions: true, variantOptions: true },
      });
    },
    products: async (_: any, args: { where?: { featured?: boolean } }) => {
      const featured = args.where?.featured;
      const key = typeof featured !== "boolean" ? catalogKeys.products : featured ? catalogKeys.featured : catalogKeys.standard;
      return readCatalog(key, 30, () => prisma.product.findMany({
        where: {
          ...(typeof featured === "boolean" ? { featured } : {}),
          status: "active",
        },
        include: {
          images: { orderBy: productImageOrder },
          dimensions: true,
          variantOptions: true,
          Review: {
            select: {
              rating: true,
            },
          },
        },
      }));
    },

    productBySlug: async (_: any, args: { slug: string }) => {
      try {
        const product = await prisma.product.findUnique({
          where: { slug: args.slug, status: "active" },
          include: {
            images: { orderBy: productImageOrder },
            dimensions: true,
            variantOptions: true,
            Review: {
              include: {
                user: {
                  select: {
                    firstName: true,
                    lastName: true,
                    emailVerified: true,
                  },
                },
              },
            },
          },
        });
        if (!product) return null;

        return product;
      } catch (error: any) {
        console.error(`❌ Prisma Error in productBySlug (${args.slug}):`, error);
        throw new Error(`Database error: ${error.message || "Unknown error"}`);
      }
    },
  },

  Mutation: {
    createProduct: async (
      _: any,
      args: CreateProductArgs,
      context: { userId: string }
    ) => {
      const productData = args.data;

      try {
        const { userId } = context;
        if (!userId) throw new Error("Unauthorized");
        const userRole = await isAdmin(userId);
        if (userRole.role !== "ADMIN") throw new Error("Not authorized");

        if (productData.images) {
          const error = productGalleryError(productData.images, productData.featuredImage);
          if (error) throw new Error(error);
        }

        const { id, images, ...fields } = productData;
        if (id !== undefined && (typeof id !== "string" || !id.trim() || id !== id.trim())) {
          throw new GraphQLError("Product ID must be a non-empty string without surrounding whitespace.", {
            extensions: { code: "BAD_USER_INPUT" },
          });
        }

        // Check duplicate slug
        const existing = await prisma.product.findUnique({
          where: { slug: productData.slug },
        });
        if (existing) throw new Error("Product with this slug already exists");

        const product = await prisma.$transaction(async tx => {
          const created = await tx.product.create({
            data: {
              ...fields,
              id: id ?? randomUUID(),
              featuredImage: fields.featuredImage ?? 0,
              dimensions: productData?.dimensions
                ? {
                  create: {
                    weight: productData.dimensions.weight,
                    length: productData.dimensions.length,
                    width: productData.dimensions.width,
                    height: productData.dimensions.height,
                  },
                }
                : undefined,
              variantOptions: productData?.variantOptions
                ? {
                  create: productData?.variantOptions.map((opt: any) => ({
                    name: opt.name,
                    values: opt.values,
                  })),
                }
                : undefined,
            },
          });
          if (images) await saveProductGallery(tx, created.id, images, [], productData.featuredImage ?? 0);
          return tx.product.findUniqueOrThrow({
            where: { id: created.id },
            include: { images: { orderBy: productImageOrder }, dimensions: true, variantOptions: true },
          });
        }, { timeout: 25000 });
        await invalidateProducts();
        return product;
      } catch (error: any) {
        if (error instanceof GraphQLError) throw error;
        if (error.code === "P2011") {
          throw new GraphQLError("Complete all required product fields.", { extensions: { code: "BAD_USER_INPUT" } });
        }
        console.error("❌ Create Product Error:", error);

        // Provide specific error messages
        if (error.code === 'P2002') {
          const field = error.meta?.target?.[0] || 'field';
          throw new Error(`A product with this ${field} already exists`);
        }

        if (error.message.includes('slug')) {
          throw new Error("Product with this slug already exists");
        }

        throw new Error(error.message || "Failed to create product. Please check all required fields.");
      }
    },

    updateProduct: async (
      _: any,
      { slug, data }: { slug: string; data: CreateProductInput },
      context: { userId: string }
    ) => {
      try {
        const { userId } = context;
        if (!userId) throw new Error("Unauthorized");

        const userRole = await isAdmin(userId);
        if (userRole.role !== "ADMIN") throw new Error("Not authorized");

        const { id: _id, images, featuredImage, variantOptions, ...rest } = data;
        if (images) {
          const error = productGalleryError(images, featuredImage);
          if (error) throw new Error(error);
        }

        const updated = await prisma.$transaction(async tx => {
          const current = await tx.product.update({
            where: { slug },
            data: {
              ...rest,

              // Dimensions update
              dimensions: rest.dimensions
                ? {
                  upsert: {
                    create: rest.dimensions,
                    update: rest.dimensions,
                  },
                }
                : undefined,

              // ✅ Variant Options update
              variantOptions: variantOptions
                ? {
                  deleteMany: {}, // remove old
                  create: variantOptions.map((opt) => ({
                    name: opt.name,
                    values: opt.values,
                  })),
                }
                : undefined,
            },

            include: { images: { orderBy: productImageOrder } },
          });
          if (images) {
            await saveProductGallery(tx, current.id, images, current.images,
              featuredImage ?? Math.min(Math.max(current.featuredImage, 0), images.length - 1));
          } else if (featuredImage !== undefined) {
            if (productGalleryError(current.images, featuredImage)) throw new Error("Choose a featured image from the gallery.");
            await tx.product.update({
              where: { id: current.id },
              data: { featuredImage, featuredGalleryImageId: current.images[featuredImage].id },
            });
          }
          return tx.product.findUniqueOrThrow({
            where: { id: current.id },
            include: { images: { orderBy: productImageOrder }, dimensions: true, variantOptions: true },
          });
        }, { isolationLevel: "Serializable", timeout: 25000 });

        await invalidateProducts();

        return updated;
      } catch (error: any) {
        if (error instanceof GraphQLError) throw error;
        if (error.code === "P2011") {
          throw new GraphQLError("Complete all required product fields.", { extensions: { code: "BAD_USER_INPUT" } });
        }
        console.error("❌ Update Product Error:", error);

        if (error.code === 'P2025') {
          throw new Error("Product not found");
        }

        if (error.code === 'P2002') {
          const field = error.meta?.target?.[0] || 'field';
          throw new Error(`A product with this ${field} already exists`);
        }

        throw new Error(error.message || "Failed to update product");
      }
    },

    deleteProduct: async (
      _: any,
      { slug }: { slug: string },
      context: { userId: string }
    ) => {
      try {
        if (!context.userId) throw new Error("Unauthorized");

        const userRole = await isAdmin(context?.userId);
        if (userRole.role !== "ADMIN") throw new Error("Not authorized");

        const deleted = await prisma.$transaction(tx => tx.product.delete({
          where: { slug, OrderItem: { none: {} } },
        }), { isolationLevel: "Serializable" });
        await invalidateProducts();

        return deleted;
      } catch (error) {
        throw new Error("Failed to delete product");
      }
    },
  },
};

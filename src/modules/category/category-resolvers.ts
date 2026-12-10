import { prisma } from "@/src/lib/db";
import { catalogKeys, invalidateCatalog, readCatalog } from "@/src/lib/catalog-cache";
import { Category, SubCategory } from "./categoryTypes";
import { isAdmin } from "@/src/lib/isAdmin";
import { isPlaceholderDatabase } from "@/src/lib/environment";

export const CategoryResolvers = {
  Query: {
    categories: async () => {
      if (isPlaceholderDatabase()) return [];
      return readCatalog(catalogKeys.categories, 120, () =>
        prisma.category.findMany({ include: { subcategories: true } }));
    },
    category: (_: unknown, { id }: { id: string }) =>
      prisma.category.findUnique({ where: { id }, include: { subcategories: true } }),
    subcategories: () => readCatalog(catalogKeys.subcategories, 120, () =>
      prisma.subCategory.findMany({ include: { category: true } })),
    subcategory: (_: unknown, { id }: { id: string }) =>
      prisma.subCategory.findUnique({ where: { id }, include: { category: true } }),
  },

  Mutation: {
    createCategory: async (
      _: any,
      args: { input: Category },
      context: { userId: string }
    ) => {
      try {
        const userId = context.userId;
        if (!userId) throw new Error("Unauthorized");
        const isUserAdmin = await isAdmin(userId);
        if (!isUserAdmin) throw new Error("Forbidden");
        if (isUserAdmin.role !== "ADMIN") throw new Error("Forbidden");
        const category = await prisma.category.create({
          data: {
            id: args.input.id,
            name: args.input.name,
            description: args.input.description,
            imageUrl: args.input.imageUrl,
            createdAt: args.input.createdAt,
            updatedAt: args.input.updatedAt,
          },
        });
        await invalidateCatalog(catalogKeys.categories, catalogKeys.subcategories);
        return category;
      } catch (error) {
        throw new Error("Failed to create category");
      }
    },
    createSubCategory: async (
      _: any,
      args: { input: SubCategory },
      context: { userId: string }
    ) => {
      try {
        const userId = context.userId;
        if (!userId) throw new Error("Unauthorized");
        const isUserAdmin = await isAdmin(userId);
        if (!isUserAdmin) throw new Error("Forbidden");
        if (isUserAdmin.role !== "ADMIN") throw new Error("Forbidden");
        const subcategory = await prisma.subCategory.create({
          data: {
            id: args.input.id,
            name: args.input.name,
            categoryId: args.input.categoryId,
            createdAt: args.input.createdAt,
            updatedAt: args.input.updatedAt,
          },
        });
        await invalidateCatalog(catalogKeys.categories, catalogKeys.subcategories);
        return subcategory;
      } catch (error) {
        throw new Error("Failed to create subcategory");
      }
    },
    deleteCategory: async (
      _: any,
      args: { id: string },
      context: { userId: string }
    ) => {
      try {
        const userId = context.userId;
        if (!userId) throw new Error("Unauthorized");
        const isUserAdmin = await isAdmin(userId);
        if (!isUserAdmin) throw new Error("Forbidden");
        if (isUserAdmin.role !== "ADMIN") throw new Error("Forbidden");
        const deleted = await prisma.category.delete({
          where: { id: args.id },
        });
        await invalidateCatalog(catalogKeys.categories, catalogKeys.subcategories);
        return !!deleted;
      } catch (error) {}
    },
    updateCategory: async (
      _: any,
      args: { id: string; input: Category },
      context: { userId: string }
    ) => {
      try {
        const userId = context.userId;
        if (!userId) throw new Error("Unauthorized");
        const isUserAdmin = await isAdmin(userId);
        if (!isUserAdmin) throw new Error("Forbidden");
        if (isUserAdmin.role !== "ADMIN") throw new Error("Forbidden");
        const updated = await prisma.category.update({
          where: { id: args.id },
          data: {
            name: args.input.name,
            description: args.input.description,
            imageUrl: args.input.imageUrl,
            updatedAt: new Date(),
          },
        });
        await invalidateCatalog(catalogKeys.categories, catalogKeys.subcategories);
        return updated;
      } catch (error) {
        throw new Error("Failed to update category");
      }
    },
    updateSubCategory: async (
      _: any,
      args: { id: string; input: SubCategory },
      context: { userId: string }
    ) => {
      try {
        const userId = context.userId;
        if (!userId) throw new Error("Unauthorized");
        const isUserAdmin = await isAdmin(userId);
        if (!isUserAdmin) throw new Error("Forbidden");
        if (isUserAdmin.role !== "ADMIN") throw new Error("Forbidden");
        const updated = await prisma.subCategory.update({
          where: { id: args.id },
          data: {
            name: args.input.name,
            categoryId: args.input.categoryId,
            updatedAt: new Date(),
          },
        });
        await invalidateCatalog(catalogKeys.categories, catalogKeys.subcategories);
        return updated;
      } catch (error) {
        throw new Error("Failed to update subcategory");
      }
    },
    deleteSubCategory: async (
      _: any,
      args: { id: string },
      context: { userId: string }
    ) => {
      try {
        const userId = context.userId;
        if (!userId) throw new Error("Unauthorized");
        const isUserAdmin = await isAdmin(userId);
        if (!isUserAdmin) throw new Error("Forbidden");
        if (isUserAdmin.role !== "ADMIN") throw new Error("Forbidden");
        const deleted = await prisma.subCategory.delete({
          where: { id: args.id },
        });
        await invalidateCatalog(catalogKeys.categories, catalogKeys.subcategories);
        return !!deleted;
      } catch (error) {
        throw new Error("Failed to delete subcategory");
      }
    },
  },
};

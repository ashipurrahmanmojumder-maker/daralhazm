import { prisma } from "@/src/lib/db";
import { invalidateProducts } from "@/src/lib/catalog-cache";

const publicAuthor = { firstName: true, lastName: true, emailVerified: true } as const;

export const ReviewResolvers = {
  Query: {
    reviews: async (_: any) => {
      try {
        return await prisma.review.findMany({
          where: { product: { status: "active" } },
          include: { user: { select: publicAuthor } },
        });
      } catch (error: any) {
        throw new Error(error.message);
      }
    },
  },

  Mutation: {
    createReview: async (
      _: any,
      args: {
        data: {
          rating: number;
          comment: string;
          productId: string;
          userId: string;
          slug: string;
        };
      },
      context: { userId: string | null }
    ) => {
      try {
        const { rating, comment, productId } = args.data;
        const { userId } = context;
        if (!userId || userId !== args.data.userId) throw new Error("Forbidden");

        const review = await prisma.review.create({
          data: {
            rating: rating,
            comment: comment,
            userId: userId,
            productId: productId,
          },
          include: { user: { select: publicAuthor } },
        });
        await invalidateProducts();
        return review;
      } catch (error: any) {
        throw new Error(error.message);
      }
    },
  },
};

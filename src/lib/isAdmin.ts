import { GraphQLError } from "graphql";
import { prisma } from "./db";

export async function isAdmin(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, emailVerified: true },
  });
  return { role: user && user.emailVerified ? user.role : "USER" };
}

export const validateAdmin = async (userId: string | null | undefined) => {
  if (!userId) throw new GraphQLError("Unauthorized", { extensions: { code: "UNAUTHENTICATED" } });
  const user = await isAdmin(userId);
  if (user.role !== "ADMIN") throw new GraphQLError("Forbidden", { extensions: { code: "FORBIDDEN" } });
  return user;
};

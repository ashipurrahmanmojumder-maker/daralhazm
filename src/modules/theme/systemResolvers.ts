import { prisma } from "@/src/lib/db";
import { isAdmin, validateAdmin } from "@/src/lib/isAdmin";
import { isPlaceholderDatabase } from "@/src/lib/environment";

export const themeResolvers = {
  Query: {
    getSystemSetting: async (_parent: any, _args: any) => {
      if (isPlaceholderDatabase()) {
        return { id: "theme-placeholder", theme: "light", layoutStyle: "fullscreen" };
      }
      // const { userId } = context;
      // if (!userId) throw new Error("user ID not found");
      // const role = await isAdmin(userId);
      // if (role.role !== "ADMIN") throw new Error("Not authorized");
      try {
        const setting = await prisma.themeSetting.findFirst();
        if (!setting) {
          return await prisma.themeSetting.create({
            data: { theme: "light", layoutStyle: "fullscreen" },
          });
        }
        return setting;
      } catch (error: any) {
        throw new Error(error.message);
      }
    },
  },
  Mutation: {
    updateSystemTheme: async (
      _: any,
      args: { theme: string; layoutStyle?: string },
      context: { userId: string }
    ) => {
      const { userId } = context;
      if (!userId) throw new Error("user ID not found");
      const role = await isAdmin(userId);
      if (role.role !== "ADMIN") throw new Error("Not authorized");
      try {
        const setting = await prisma.themeSetting.updateMany({
          data: {
            theme: args.theme,
          },
        });
        return await prisma.themeSetting.findFirst();
      } catch (error: any) {
        throw new Error(error.message);
      }
    },
    updateSystemLayout: async (
      _: any,
      args: { layoutStyle: string },
      context: { userId: string }
    ) => {
      const { userId } = context;
      await validateAdmin(userId);

      try {
        const setting = await prisma.themeSetting.updateMany({
          data: { layoutStyle: args.layoutStyle },
        });
        return await prisma.themeSetting.findFirst();
      } catch (error) {
        throw new Error((error as Error).message);
      }
    },
  },
};

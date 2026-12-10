import { prisma } from "@/src/lib/db";
import { validateAdmin } from "@/src/lib/isAdmin";

export const paymentResolvers = {
  Query: {
    getPaymentSettings: async (
      _parent: any,
      _args: any,
      _context: { userId: string }
    ) => {
      try {
        return await prisma.paymentSetting.findFirst();
      } catch {
        throw new Error("Failed to fetch payment settings");
      }
    },
  },
  Mutation: {
    updatePaymentSettings: async (
      _: any,
      args: { stripeEnabled: boolean; codEnabled: boolean },
      context: any
    ) => {
      await validateAdmin(context.userId);
      try {
        let paymentSettings = await prisma.paymentSetting.findFirst();
        if (!paymentSettings) {
          paymentSettings = await prisma.paymentSetting.create({
            data: {
              stripeEnabled: args.stripeEnabled,
              codEnabled: args.codEnabled,
            },
          });
        } else {
          paymentSettings = await prisma.paymentSetting.update({
            where: { id: paymentSettings.id },
            data: {
              stripeEnabled: args.stripeEnabled,
              codEnabled: args.codEnabled,
            },
          });
        }

        return paymentSettings;
      } catch {
        throw new Error("Failed to update payment settings");
      }
    },
  },
};

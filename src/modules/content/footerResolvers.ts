import { validateAdmin } from "@/src/lib/isAdmin";
import { prisma } from "@/src/lib/db";
import { isPlaceholderDatabase } from "@/src/lib/environment";

export const footerResolvers = {
  Query: {
    getFooterContent: async () => {
      if (isPlaceholderDatabase()) {
        return {
          id: "FOOTER",
          brandDesc: "",
          phone: "",
          email: "",
          address: "",
          facebook: null,
          instagram: null,
          twitter: null,
          newsletterTitle: "",
          newsletterDesc: "",
          copyrightText: "",
          footerLinks: [],
        };
      }
      let footer = await (prisma as any).footerContent.findFirst({
        where: { id: "FOOTER" },
      });

      if (!footer) {
        // Create default if not exists
        footer = await (prisma as any).footerContent.create({
          data: {
            id: "FOOTER",
            footerLinks: [
              {
                title: "Shop",
                links: [
                  { name: "Perfumes", href: "/products?category=perfumes" },
                  { name: "Oud & Attar", href: "/products?category=oud-attar" },
                  { name: "Bakhoor", href: "/products?category=bakhoor" },
                  { name: "Gift Sets", href: "/products?category=gift-sets" },
                  { name: "Luxury Gift Sets", href: "/products?category=gift-sets" },
                ],
              },
              {
                title: "Occasions",
                links: [
                  { name: "Valentine's Day", href: "/occasions/valentines" },
                  { name: "Mother's Day", href: "/occasions/mothers-day" },
                  { name: "Birthdays", href: "/occasions/birthday" },
                  { name: "Anniversaries", href: "/occasions/anniversary" },
                  { name: "Congratulations", href: "/occasions/congratulations" },
                ],
              },
              {
                title: "Services",
                links: [
                  { name: "Same-Day Delivery", href: "/delivery" },
                  { name: "Customer Support", href: "/contact" },
                  { name: "Track an Order", href: "/track-order" },
                  { name: "Privacy Policy", href: "/privacy" },
                  { name: "Terms and Conditions", href: "/terms" },
                ],
              },
              {
                title: "Support",
                links: [
                  { name: "Contact Us", href: "/contact" },
                  { name: "Track Order", href: "/track-order" },
                  { name: "Delivery", href: "/delivery" },
                  { name: "Contact", href: "/contact" },
                ],
              },
            ],
          },
        });
      }

      return footer;
    },
  },

  Mutation: {
    updateFooterContent: async (_: any, { input }: any, context: { userId: string | null }) => {
      await validateAdmin(context.userId);
      // Ensure it exists first (though getFooterContent usually handles init, direct mutation calls might need this)
      const existing = await (prisma as any).footerContent.findFirst({ where: { id: "FOOTER" } });
      
      if (!existing) {
         // Create with defaults merged with input
         return await (prisma as any).footerContent.create({
             data: {
                 id: "FOOTER",
                 ...input,
                 footerLinks: input.footerLinks || [], // Fallback if not provided in create
             }
         });
      }

      return await (prisma as any).footerContent.update({
        where: { id: "FOOTER" },
        data: {
            ...input,
            // Explicitly set Json if provided, otherwise standard update rules apply
        },
      });
    },
  },
};

import { prisma } from "@/src/lib/db";
import { isPlaceholderDatabase } from "@/src/lib/environment";
import { readOptionalStorefrontContent } from "@/src/lib/storefront-read";
import { storefrontBrand } from "@/src/lib/storefront-brand";
import { whatsappSupportLink } from "@/src/lib/marketing/support";
import FooterClient from "./FooterClient";

// Default content if DB is empty
const defaultFooterData = {
  brandDesc: "Modern Arabian fragrance, presented with quiet confidence.",
  phone: "",
  email: "",
  address: "",
  facebook: "",
  instagram: "",
  twitter: "",
  newsletterTitle: "",
  newsletterDesc: "",
  copyrightText: "DAR AL-HAZM PERFUME",
  footerLinks: []
};

const Footer = async () => {
  let content = null;
  let storeSettings = null;

  if (!isPlaceholderDatabase()) {
    [content, storeSettings] = await Promise.all([
      readOptionalStorefrontContent("footer", () => prisma.footerContent.findFirst({ where: { id: "FOOTER" } })),
      storefrontBrand()
    ]);
  }

  const footerData = content ? {
    brandDesc: content.brandDesc,
    phone: content.phone,
    email: content.email,
    address: content.address,
    facebook: content.facebook,
    instagram: content.instagram,
    twitter: content.twitter,
    newsletterTitle: content.newsletterTitle,
    newsletterDesc: content.newsletterDesc,
    copyrightText: content.copyrightText,
    footerLinks: Array.isArray(content.footerLinks) ? content.footerLinks : defaultFooterData.footerLinks,
  } : defaultFooterData;

  const finalData = {
    ...footerData,
    whatsappUrl: whatsappSupportLink(process.env.WHATSAPP_SUPPORT_PHONE),
    logoUrl: storeSettings?.logoUrl,
    storeName: storeSettings?.storeName,
    footerLinks: (footerData.footerLinks as any[]).map(section => ({
      title: section.title || "",
      links: Array.isArray(section.links) ? section.links.map((l: any) => ({
        name: l.name || "",
        href: l.href || "#"
      })) : []
    }))
  };

  return <FooterClient data={finalData} />;
};

export default Footer;


import { prisma } from "@/src/lib/db";
export const dynamic = "force-dynamic";
import ContactClient from "./ContactClient";

interface ContactInfoItem {
  title: string;
  details: string[];
  description: string;
}

export default async function ContactPage() {
  let content = null;
  try {
    content = await prisma.contactPageContent.findFirst({
      where: { id: "CONTACT_PAGE" },
    });
  } catch (error) {
    console.error("Failed to fetch contact page content:", error);
  }

  // Safe parsing of contactInfo
  const contactInfo = (content?.contactInfo as unknown as ContactInfoItem[]) ?? [];

  const safeContent = {
    heroTitle: content?.heroTitle || "Contact Us",
    heroDesc: content?.heroDesc || "For questions about fragrances or orders, use the contact details below.",
    heroImage: content?.heroImage || null,
    mapEmbedUrl: (content as any)?.mapEmbedUrl || null,
  };

  return (
    <ContactClient
      content={safeContent}
      contactInfo={contactInfo}
    />
  );
}

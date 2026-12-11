
import { prisma } from "@/src/lib/db";
export const dynamic = "force-dynamic";
import AboutClient from "./AboutClient";

interface StatItem {
  number: string;
  label: string;
}

interface ValueItem {
  icon: string;
  title: string;
  description: string;
}

interface TeamMember {
  name: string;
  role: string;
  image: string;
  description: string;
}

export default async function AboutPage() {
  let content = null;
  try {
    content = await prisma.aboutPageContent.findFirst({
      where: { id: "ABOUT_PAGE" },
    });
  } catch (error) {
    console.error("Failed to fetch about page content:", error);
  }

  const stats = (content?.stats as unknown as StatItem[]) ?? [];
  const values = (content?.values as unknown as ValueItem[]) ?? [];
  const team = (content?.team as unknown as TeamMember[]) ?? [];

  // Construct a safe content object to pass
  const safeContent = {
    heroTitle: content?.heroTitle || "About Us",
    heroDesc: content?.heroDesc || "Luxury Arabian perfumes, oud, attar and gift sets.",
    heroImage: content?.heroImage || null,
    storyTitle: content?.storyTitle || "Our Story",
    storyDesc1: content?.storyDesc1 || "",
    storyDesc2: content?.storyDesc2 || "",
    storyImage: content?.storyImage || null,
  };

  return (
    <AboutClient
      content={safeContent}
      stats={stats}
      values={values}
      team={team}
    />
  );
}

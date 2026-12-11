import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/src/lib/db";
import { getSessionUserId } from "@/src/lib/session";
import DocumentLayout, { documentMetadata, documentViewport } from "@/src/components/layout/DocumentLayout";
import AdminLayoutClient from "./AdminLayoutClient";

export const viewport = documentViewport;

export const metadata: Metadata = {
  ...documentMetadata,
  title: "Dar Al-Hazm | Administrator",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const actor = await getSessionUserId();
  if (!actor) redirect("/auth/login?callbackUrl=%2Fdashboard");
  const user = await prisma.user.findFirst({
    where: { id: actor, role: "ADMIN", emailVerified: true },
    select: { firstName: true, lastName: true, email: true },
  });
  if (!user) redirect("/account/settings");
  return <DocumentLayout locale="en"><AdminLayoutClient user={user}>{children}</AdminLayoutClient></DocumentLayout>;
}

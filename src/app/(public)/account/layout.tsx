import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/src/lib/session";

export default async function AccountLayout({ children }: { children: ReactNode }) {
  if (!(await getSessionUserId())) redirect("/auth/login?callbackUrl=%2Faccount%2Fsettings");
  return children;
}

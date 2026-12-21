import { routeLocale, type LocaleParams } from "@/src/i18n/server";
import { translator } from "@/src/i18n/messages";
import { languagePath } from "@/src/i18n/locale";
import type { ReactNode } from "react";
import Link from "@/src/i18n/client";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/src/lib/session";
import AccountSignOut from "./AccountSignOut";

export default async function AccountLayout({ children, params }: LocaleParams & { children: ReactNode }) {
  const locale = await routeLocale(params);
  if (!(await getSessionUserId())) redirect(languagePath(locale, "/auth/login?callbackUrl=%2Faccount"));
  const t = translator(locale);
  return <div className="shopping-experience min-h-[65vh]">
    <nav aria-label={t("Customer account")} className="mx-auto flex max-w-[82rem] flex-wrap gap-x-6 border-b border-perfume-sand px-5 py-2 sm:px-10">
      {[["/account", "Overview"], ["/account/orders", "Orders"], ["/account/settings", "Profile"], ["/wishlist", "Wishlist"]].map(([href, label]) =>
        <Link key={href} href={href} className="inline-flex min-h-11 items-center text-sm font-semibold hover:underline">{t(label)}</Link>)}
      <AccountSignOut label={t("Sign out")} redirectTo={languagePath(locale, "/auth/login")} />
    </nav>
    {children}
  </div>;
}

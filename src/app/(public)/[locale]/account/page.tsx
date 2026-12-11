import { routeLocale, type LocaleParams } from "@/src/i18n/server";
import { translator } from "@/src/i18n/messages";
﻿import Link from "@/src/i18n/client";

export default async function AccountPage({ params }: LocaleParams) {
  const t = translator(await routeLocale(params));
  return <section className="mx-auto max-w-[82rem] px-5 py-10 sm:px-10 sm:py-14">
    <h1 className="shopping-title">{t("Your account")}</h1>
    <div className="mt-6 grid gap-4 md:grid-cols-3">
      {[["/account/orders", "Order history", "View orders and invoices."], ["/account/settings", "Profile", "Manage your contact details and preferences."], ["/track-order", "Track an order", "Look up an order using its reference and checkout email."]].map(([href, label, detail]) =>
        <Link key={href} href={href} className="shopping-panel block min-h-32 p-5 hover:border-perfume-green">
          <h2 className="font-cormorant text-3xl font-semibold">{t(label)}</h2><p className="mt-2 text-sm">{t(detail)}</p>
        </Link>)}
    </div>
  </section>;
}

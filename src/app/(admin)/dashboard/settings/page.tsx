import Link from "next/link";
import { ArrowRight, CreditCard, Palette, Settings, Shield } from "lucide-react";

const settingCards = [
  {
    title: "General",
    description: "Store information, tax and delivery configuration.",
    href: "/dashboard/settings/general",
    icon: Settings,
  },
  {
    title: "Payments",
    description: "Manage Stripe and cash-on-delivery availability.",
    href: "/dashboard/settings/payments",
    icon: CreditCard,
  },
  {
    title: "Appearance",
    description: "Manage the store theme and layout.",
    href: "/dashboard/settings/appearance",
    icon: Palette,
  },
  {
    title: "Administrators",
    description: "Review administrative access.",
    href: "/dashboard/settings/admins",
    icon: Shield,
  },
];

export default function SettingsOverviewPage() {
  return (
    <section className="space-y-5" aria-labelledby="settings-heading">
      <h1 id="settings-heading" className="font-cormorant text-3xl font-bold">Store settings</h1>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {settingCards.map(({ title, description, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="group flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-sm hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <div className="flex items-center justify-between text-primary">
              <Icon aria-hidden="true" className="size-5" />
              <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
            </div>
            <div>
              <h2 className="font-semibold text-foreground">{title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{description}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

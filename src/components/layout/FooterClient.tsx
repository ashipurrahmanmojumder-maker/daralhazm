"use client";

import { useLocale, useTranslations } from "@/src/i18n/client";
import Link from "@/src/i18n/client";
import LanguageSelector from "./LanguageSelector";
import { Instagram, Facebook } from "lucide-react";

interface FooterData {
  brandDesc: string;
  phone: string;
  email: string;
  address: string;
  facebook: string | null;
  instagram: string | null;
  twitter: string | null;
  newsletterTitle: string;
  newsletterDesc: string;
  copyrightText: string;
  footerLinks: Array<{ title: string; links: Array<{ name: string; href: string }> }>;
  logoUrl?: string | null;
  storeName?: string;
  whatsappUrl?: string;
}

export default function FooterClient({ data }: { data: FooterData }) {
  const t = useTranslations();
  const locale = useLocale();
  return (
    <footer data-storefront-footer className="bg-perfume-darkGreen text-perfume-ivory">
      <div className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8 lg:px-10 lg:py-14">
        <div data-footer-columns className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr] xl:gap-16">
          <div>
            <Link href="/" className="inline-block" dir="ltr" lang="en">
              <span className="block font-cormorant text-2xl font-semibold tracking-[0.12em]">DAR AL-HAZM</span>
              <span className="mt-1 block text-[9px] font-bold uppercase tracking-[0.48em] text-perfume-gold">Perfume</span>
            </Link>
            <p className="mt-6 max-w-sm text-sm leading-7 text-perfume-sand">
              <bdi>{t(data.brandDesc || "Modern Arabian fragrance, presented with quiet confidence.")}</bdi>
            </p>
            {(data.email || data.phone || data.address) && (
              <div className="mt-5 space-y-2 text-sm text-perfume-sand">
                {data.email && <p><a href={`mailto:${data.email}`} className="hover:text-perfume-gold"><bdi dir="ltr">{data.email}</bdi></a></p>}
                {data.phone && <p><a href={`tel:${data.phone}`} className="hover:text-perfume-gold"><bdi dir="ltr">{data.phone}</bdi></a></p>}
                {data.address && <p>{data.address}</p>}
              </div>
            )}
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-perfume-gold">{t("Shop")}</h2>
            <div className="mt-5 flex flex-col gap-3 text-sm text-perfume-ivory">
              <Link href="/collections/perfumes" className="hover:text-perfume-gold">{t("Perfumes")}</Link>
              <Link href="/collections/oud-attar" className="hover:text-perfume-gold">{t("Oud & Attar")}</Link>
              <Link href="/collections/bakhoor" className="hover:text-perfume-gold">{t("Bakhoor")}</Link>
              <Link href="/collections/gift-sets" className="hover:text-perfume-gold">{t("Gift Sets")}</Link>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-perfume-gold">{t("Customer Care")}</h2>
            <div className="mt-5 flex flex-col gap-3 text-sm">
              <Link href="/track-order" className="hover:text-perfume-gold">{t("Track Order")}</Link>
              <Link href="/delivery" className="hover:text-perfume-gold">{t("Delivery")}</Link>
              <Link href="/contact" className="hover:text-perfume-gold">{t("Contact")}</Link>
              {data.whatsappUrl && <a href={data.whatsappUrl} className="hover:text-perfume-gold">{locale === "ar" ? "الدعم عبر واتساب" : "WhatsApp support"}</a>}
              <Link href="/account" className="hover:text-perfume-gold">{t("Account")}</Link>
            </div>
          </div>


        </div>

        <div className="mt-10 flex flex-col gap-5 border-t border-perfume-ivory/10 pt-6 text-xs text-perfume-sand sm:flex-row sm:items-center sm:justify-between">
          <p><bdi dir="ltr" lang="en" translate="no">© {new Date().getFullYear()} DAR AL-HAZM PERFUME</bdi>{locale === "ar" && <> · {t("All rights reserved.")}</>}</p>
          <div className="flex flex-wrap gap-5">
            <Link href="/privacy" className="hover:text-perfume-gold">{t("Privacy")}</Link>
            <Link href="/terms" className="hover:text-perfume-gold">{t("Terms")}</Link>
            <Link href="/cookies" className="hover:text-perfume-gold">{t("Cookies")}</Link>
          </div>
          <LanguageSelector />
          <div className="flex gap-3">
            {data.instagram && <a href={data.instagram} target="_blank" rel="noreferrer" aria-label="Instagram" className="hover:text-perfume-gold"><Instagram className="h-4 w-4" /></a>}
            {data.facebook && <a href={data.facebook} target="_blank" rel="noreferrer" aria-label="Facebook" className="hover:text-perfume-gold"><Facebook className="h-4 w-4" /></a>}
          </div>
        </div>
      </div>
    </footer>
  );
}

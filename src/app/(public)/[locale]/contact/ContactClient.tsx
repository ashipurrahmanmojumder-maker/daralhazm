"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "@/src/i18n/client";

interface ContactClientProps {
  content: { heroTitle: string; heroDesc: string; heroImage: string | null; mapEmbedUrl?: string | null };
  contactInfo: Array<{ title: string; details: string[]; description: string }>;
}

export default function ContactClient({ content, contactInfo }: ContactClientProps) {
  const locale = useLocale();
  const t = useTranslations();
  const map = content.mapEmbedUrl && URL.canParse(content.mapEmbedUrl) ? new URL(content.mapEmbedUrl) : null;
  const cards = contactInfo.filter(item => Array.isArray(item.details) && item.details.length > 0);
  return (
    <section className="shopping-experience min-h-[65vh] px-5 py-12 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <h1 className="shopping-title" dir="auto">{locale === "ar" ? t("Contact Us") : content.heroTitle}</h1>
        <p className="mt-4 max-w-prose" dir="auto">{locale === "ar" ? t("For questions about fragrances or orders, use the contact details below.") : content.heroDesc}</p>
        {content.heroImage && <div className="relative mt-8 aspect-[3/1] overflow-hidden">
          <Image src={content.heroImage} fill sizes="(max-width: 1024px) 100vw, 1024px" alt="" className="object-cover" />
        </div>}
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {cards.map((item, index) => (
            <section key={index} className="shopping-panel p-5">
              <h2 className="font-cormorant text-2xl" dir="auto">{t(item.title)}</h2>
              {item.details.map((detail, n) => <p key={n} className="mt-2 break-words"><bdi>{/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(detail) ? <a href={`mailto:${detail}`}>{detail}</a> : /^\+?[\d -]{7,20}$/.test(detail) ? <a href={`tel:${detail.replace(/[ -]/g, "")}`}>{detail}</a> : detail}</bdi></p>)}
              {item.description && <p className="mt-2" dir="auto">{item.description}</p>}
            </section>
          ))}
          {!cards.length && <p>{t("Contact channels will appear here when available.")}</p>}
        </div>
        {map?.protocol === "https:" && ["www.google.com", "maps.google.com"].includes(map.hostname) && map.pathname === "/maps/embed" &&
          <iframe className="mt-8 h-80 w-full rounded-xl" src={map.href} title={t("Location")} loading="lazy" referrerPolicy="no-referrer" />
        }
      </div>
    </section>
  );
}

import AnalyticsView from "@/src/components/layout/AnalyticsView";
import { translator } from "@/src/i18n/messages";
import type { Locale } from "@/src/i18n/locale";
import Image from "next/image";
import Link from "@/src/i18n/client";
import { ArrowRight, Gift, PackageCheck, ShieldCheck } from "lucide-react";
import type { Product } from "@/src/types";
import ProductCard from "@/src/components/product/ProductCard";
import { perfumeCategories, fragranceFamilies } from "@/src/data/perfumePreview";
import { storefrontImages } from "@/src/config/storefrontImages";
import { resolveStorefrontImage } from "@/src/lib/storefrontImages";
import styles from "./PerfumeHome.module.css";

const collectionNotes = [
  "Explore the perfume collection.",
  "Discover oud fragrances and traditional perfume oils.",
  "Explore bakhoor for scenting a space.",
  "Find fragrances to give.",
];

const serviceLinks = [
  { icon: PackageCheck, title: "Delivery in the UAE", text: "See delivery information and available options.", href: "/delivery" },
  { icon: ShieldCheck, title: "Payment options", text: "Available payment methods are shown at checkout.", href: "/products" },
  { icon: Gift, title: "Help choosing a gift", text: "Contact us for help with products or orders.", href: "/contact" },
];

export default function PerfumeHome({ products, preview, locale }: { products: Product[]; preview: boolean; locale: Locale }) {
  const t = translator(locale);
  const featured = products.filter((product) => product.featured).slice(0, 4);
  const selection = featured.length ? featured : products.slice(0, 4);
  const hero = resolveStorefrontImage(storefrontImages.hero.desktop);
  const story = resolveStorefrontImage(storefrontImages.editorial.brandStory);

  return (
    <div className={styles.home}>
      {preview && <p className={styles.preview}>{t("Development preview · Fictional products · Not for sale")}</p>}

      <section className={styles.hero} aria-labelledby="hero-heading">
        <div className={styles.heroCopy}>
          <p className={styles.kicker} lang="en" dir="ltr" translate="no">Dar Al-Hazm Perfume</p>
          <h1 id="hero-heading" className={styles.display}>{locale === "ar" ? t("The art of Arabian scent") : <>The art of<br />Arabian scent.</>}</h1>
          <p className={styles.heroText}>{t("Discover perfume, oud, attar and bakhoor through the traditions of Arabian fragrance.")}</p>
          <div className={styles.actions}>
            <Link prefetch={false} className={styles.primary} href="/products">{t("Explore fragrances")} <ArrowRight aria-hidden="true" /></Link>
            <Link prefetch={false} className={styles.lightLink} href="#collections">{t("Browse collections")}</Link>
          </div>
        </div>
        <div className={styles.heroMedia}>
          <Image src={hero.src} alt="" fill priority fetchPriority="high" sizes="(max-width: 767px) 100vw, 56vw" className={styles.photo} />
        </div>
      </section>

      <section id="collections" className={`${styles.shell} ${styles.section}`} aria-labelledby="collection-heading">
        <div className={styles.sectionHeader}>
          <h2 id="collection-heading" className={styles.heading}>{t("Shop by collection")}</h2>
          <Link prefetch={false} className={styles.textLink} href="/products">{t("All fragrances")} <ArrowRight aria-hidden="true" /></Link>
        </div>
        <div className={styles.collectionGrid}>
          {perfumeCategories.map((category, index) => {
            const image = resolveStorefrontImage(category.image);
            return (
              <Link prefetch={false} key={category.name} href={category.href.replace("/products?category=", "/collections/")} className={styles.collection}>
                <div className={styles.collectionMedia}>
                  <Image src={image.src} alt="" fill sizes="(max-width: 767px) 46vw, (max-width: 1200px) 23vw, 300px" className={styles.photo} />
                </div>
                <div className={styles.collectionTitle}>
                  <h3>{t(category.name)}</h3><ArrowRight aria-hidden="true" />
                </div>
                <p>{t(collectionNotes[index])}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className={styles.catalog} aria-labelledby="featured-heading">
        <div className={`${styles.shell} ${styles.section}`}>
          <div className={styles.sectionHeader}>
            <h2 id="featured-heading" className={styles.heading}>{featured.length || !selection.length ? t("Featured perfumes") : t("Explore our fragrances")}</h2>
            {selection.length > 0 && <Link prefetch={false} className={styles.textLink} href="/products">{t("View fragrances")} <ArrowRight aria-hidden="true" /></Link>}
          </div>
          {selection.length ? (
            <div className={styles.productGrid}>
              {!preview && <AnalyticsView event="view_item_list" lines={selection.map(product => ({ product: { id: product.id, price: product.price }, quantity: 1 }))} />}
              {selection.map((product) => <ProductCard key={product.id} product={product} previewMode={preview} />)}
            </div>
          ) : (
            <div className={styles.empty}>
              <p>{t("Our perfumes will appear here when they’re available.")}</p>
              <Link prefetch={false} className={styles.textLink} href="#discovery">{t("Explore fragrance families")} <ArrowRight aria-hidden="true" /></Link>
            </div>
          )}
        </div>
      </section>

      <section className={styles.story} aria-labelledby="story-heading">
        <div className={styles.storyMedia}>
          <Image src={story.src} alt="" fill sizes="(max-width: 767px) 100vw, 50vw" className={styles.photo} />
        </div>
        <div className={styles.storyCopy}>
          <h2 id="story-heading" className={styles.heading}>{locale === "ar" ? t("Fragrance as a form of memory") : <>Fragrance as a<br />form of memory.</>}</h2>
          <p>{t("Oud, amber and incense are part of the vocabulary of Arabian perfumery. Dar Al-Hazm brings these familiar notes into a contemporary fragrance house.")}</p>
          <Link prefetch={false} className={styles.textLink} href="/about">{t("Read our story")} <ArrowRight aria-hidden="true" /></Link>
        </div>
      </section>

      <section id="discovery" className={`${styles.shell} ${styles.section}`} aria-labelledby="discovery-heading">
        <div className={styles.sectionHeader}><h2 id="discovery-heading" className={styles.heading}>{t("Find your fragrance family")}</h2></div>
        <div className={styles.families}>
          {fragranceFamilies.map((family) => (
            <Link prefetch={false} key={family.name} href={`/products?fragrance=${family.name.toLowerCase()}`}>
              <h3>{t(family.name)}</h3><span>{t(family.note)}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className={styles.service} aria-label={t("Shopping and customer care")}>
        <ul className={styles.shell}>
          {serviceLinks.map(({ icon: Icon, title, text, href }) => (
            <li key={title}><Icon aria-hidden="true" /><div><h3>{t(title)}</h3><p>{t(text)}</p>{title !== "Payment options" && <Link prefetch={false} href={href}>{title === "Delivery in the UAE" ? t("Delivery information") : t("Contact us")}</Link>}</div></li>
          ))}
        </ul>
      </section>
    </div>
  );
}

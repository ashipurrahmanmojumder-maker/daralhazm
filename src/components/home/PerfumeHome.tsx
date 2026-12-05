import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { ArrowRight, Gift, PackageCheck, ShieldCheck } from "lucide-react";
import type { Product } from "@/src/types";
import ProductCard from "@/src/components/product/ProductCard";
import { perfumeCategories, fragranceFamilies } from "@/src/data/perfumePreview";
import { storefrontImages } from "@/src/config/storefrontImages";
import { resolveStorefrontImage } from "@/src/lib/storefrontImages";

export default function PerfumeHome({
  products,
  preview,
}: {
  products: Product[];
  preview: boolean;
}) {
  const featured = products.filter((product) => product.featured).slice(0, 4);
  const arrivals = products.slice(4, 8);
  const desktopHero = resolveStorefrontImage(storefrontImages.hero.desktop);
  const mobileHero = resolveStorefrontImage(storefrontImages.hero.mobile);
  const signatureImage = resolveStorefrontImage(
    storefrontImages.collections.signature
  );
  const brandStoryImage = resolveStorefrontImage(
    storefrontImages.editorial.brandStory
  );
  const desktopHeroProps = getImageProps({
    src: desktopHero.src,
    alt: "",
    width: storefrontImages.hero.desktop.width,
    height: storefrontImages.hero.desktop.height,
    sizes: "(max-width: 1023px) 100vw, 50vw",
    unoptimized: desktopHero.src.endsWith(".svg"),
  }).props;
  const mobileHeroProps = getImageProps({
    src: mobileHero.src,
    alt: "",
    width: storefrontImages.hero.mobile.width,
    height: storefrontImages.hero.mobile.height,
    sizes: "100vw",
    unoptimized: mobileHero.src.endsWith(".svg"),
  }).props;

  return (
    <div className="bg-perfume-ivory text-perfume-charcoal">
      {preview && (
        <div className="whitespace-nowrap border-b border-perfume-sand bg-perfume-ivoryDeep px-2 py-1.5 text-center text-[9px] font-bold uppercase tracking-[0.08em] text-perfume-green">
          Development preview · fictional items · not for sale
        </div>
      )}

      <section
        className="relative grid overflow-hidden bg-perfume-green text-perfume-ivory lg:min-h-[min(76svh,850px)] lg:grid-cols-2"
        aria-labelledby="hero-heading"
      >
        <div className="absolute inset-x-0 bottom-0 z-10 order-2 flex items-end bg-gradient-to-t from-perfume-darkGreen via-perfume-darkGreen/90 to-perfume-darkGreen/0 px-5 pb-6 pt-32 sm:px-10 sm:pb-10 sm:pt-40 lg:relative lg:inset-auto lg:order-1 lg:items-center lg:bg-none lg:px-[clamp(2.5rem,8vw,8rem)] lg:py-20">
          <div className="mx-auto w-full max-w-[620px]">
            <p className="mb-2 text-[9px] font-bold uppercase tracking-[0.2em] text-perfume-goldLight sm:mb-5 sm:text-xs sm:tracking-[0.24em]">
              The Arabian fragrance house
            </p>
            <h1
              id="hero-heading"
              className="max-w-[13ch] font-cormorant text-[clamp(2.8rem,10vw,4.3rem)] leading-[0.88] tracking-[-0.035em] sm:text-[clamp(3.2rem,7.2vw,7.4rem)] sm:leading-[0.9]"
            >
              The Essence of Elegance.
            </h1>
            <p className="mt-3 max-w-md text-[13px] leading-5 text-perfume-ivory/80 sm:mt-8 sm:text-base sm:leading-7">
              Discover the timeless art of Arabian fragrance.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-4 sm:mt-10">
              <Link
                href="/products"
                className="inline-flex min-h-12 items-center justify-center border border-perfume-gold bg-perfume-gold px-6 text-[10px] font-bold uppercase tracking-[0.16em] text-perfume-darkGreen transition-colors hover:bg-transparent hover:text-perfume-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-perfume-goldLight sm:px-8 sm:text-xs"
              >
                Explore the Collection
              </Link>
              <Link
                href="/about"
                className="hidden min-h-11 items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-perfume-ivory transition-colors hover:text-perfume-goldLight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-perfume-goldLight sm:inline-flex sm:text-xs"
              >
                Discover our story <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        <div className="relative order-1 aspect-[3/4] w-full bg-perfume-greenMuted sm:aspect-[16/9] lg:order-2 lg:aspect-auto lg:min-h-full">
          <picture className="absolute inset-0 block">
            <source
              media="(max-width: 1023px)"
              srcSet={mobileHeroProps.srcSet || mobileHero.src}
              sizes="100vw"
            />
            <img
              {...desktopHeroProps}
              alt=""
              loading="eager"
              fetchPriority="high"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </picture>
          {(desktopHero.isFallback || mobileHero.isFallback) && (
            <div className="absolute bottom-3 right-3 border border-white/30 bg-perfume-darkGreen/75 px-2.5 py-1.5 text-[8px] font-bold uppercase tracking-[0.1em] text-white sm:bottom-6 sm:right-6 sm:px-3 sm:py-2 sm:text-[9px]">
              Temporary campaign image
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 lg:px-10 lg:py-24" aria-labelledby="category-heading">
        <div className="mb-8 flex items-end justify-between sm:mb-10">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-perfume-goldDeep">Discover</p>
            <h2 id="category-heading" className="mt-2 font-cormorant text-4xl sm:mt-3 sm:text-5xl">Shop by Category</h2>
          </div>
          <Link href="/products" className="hidden items-center gap-2 pb-1 text-[10px] font-bold uppercase tracking-[0.12em] text-perfume-green hover:text-perfume-goldDeep sm:flex">
            All fragrances <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
          {perfumeCategories.map((category) => {
            const image = resolveStorefrontImage(category.image);
            return (
              <Link key={category.name} href={category.href} className="group focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-perfume-gold">
                <div className="relative aspect-[4/5] overflow-hidden bg-perfume-sandLight">
                  <Image
                    src={image.src}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 47vw, (max-width: 1024px) 48vw, 25vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-[1.035]"
                  />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-perfume-darkGreen/85 to-transparent px-3 pb-4 pt-12 sm:px-5 sm:pb-5">
                    <h3 className="font-cormorant text-xl text-white sm:text-2xl">{category.name}</h3>
                    <ArrowRight className="mb-1 h-4 w-4 text-perfume-goldLight transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <ProductSection title="Bestselling Fragrances" eyebrow="House favourites" products={featured} preview={preview} />

      <section className="bg-perfume-green text-perfume-ivory">
        <div className="mx-auto grid max-w-[1440px] lg:min-h-[600px] lg:grid-cols-2">
          <div className="relative min-h-[340px] overflow-hidden bg-perfume-greenMid sm:min-h-[440px] lg:min-h-full">
            <Image
              src={signatureImage.src}
              alt=""
              fill
              sizes="(max-width: 1023px) 100vw, 50vw"
              className="object-cover transition-transform duration-700 hover:scale-[1.02]"
            />
            {signatureImage.isFallback && (
              <span className="absolute bottom-4 left-4 border border-white/30 bg-perfume-darkGreen/70 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.12em] text-white">
                Temporary campaign image
              </span>
            )}
          </div>
          <div className="flex items-center px-5 py-14 sm:px-10 lg:px-16 lg:py-20">
            <div className="max-w-lg">
              <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-perfume-goldLight">Signature Collection</p>
              <h2 className="mt-4 font-cormorant text-5xl leading-[0.98] sm:mt-5 sm:text-6xl">A Modern<br />Arabian Scent</h2>
              <p className="mt-6 max-w-md text-sm leading-7 text-perfume-ivory/75 sm:mt-7 sm:text-base">
                An editorial collection shaped around woods, amber and the character of treasured resins.
              </p>
              <Link href="/products" className="mt-7 inline-flex min-h-11 items-center gap-3 border-b border-perfume-gold text-[10px] font-bold uppercase tracking-[0.14em] text-perfume-goldLight hover:text-white sm:mt-8 sm:text-xs">
                Discover the Collection <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 lg:px-10 lg:py-24" aria-labelledby="family-heading">
        <div className="mb-8 text-center sm:mb-10">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-perfume-goldDeep">Find your scent</p>
          <h2 id="family-heading" className="mt-2 font-cormorant text-4xl sm:mt-3 sm:text-5xl">Shop by Fragrance Family</h2>
        </div>
        <div className="grid grid-cols-2 border-l border-t border-perfume-sand md:grid-cols-3 lg:grid-cols-6">
          {fragranceFamilies.map((family) => (
            <Link key={family.name} href={`/products?fragrance=${family.name.toLowerCase()}`} className="group border-b border-r border-perfume-sand px-3 py-6 text-center transition-colors hover:bg-perfume-green hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-perfume-gold sm:px-5 sm:py-9">
              <h3 className="font-cormorant text-2xl sm:text-[27px]">{family.name}</h3>
              <p className="mt-2 text-[10px] leading-5 opacity-65 sm:text-[11px]">{family.note}</p>
            </Link>
          ))}
        </div>
      </section>

      <ProductSection title="New Arrivals" eyebrow="Recently added" products={arrivals.length ? arrivals : products.slice(0, 4)} preview={preview} />

      <section className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 lg:px-10 lg:py-24">
        <div className="grid overflow-hidden border border-perfume-sand lg:grid-cols-2">
          <div className="flex items-center px-6 py-12 sm:px-12 sm:py-16 lg:px-16 lg:py-20">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-perfume-goldDeep">Our Story</p>
              <h2 className="mt-4 font-cormorant text-4xl leading-[1.02] sm:mt-5 sm:text-5xl">Fragrance as<br />a form of memory.</h2>
              <p className="mt-6 max-w-lg text-sm leading-7 text-perfume-charcoal/70 sm:mt-7 sm:text-base">
                Dar Al-Hazm explores the art of Arabian perfumery through modern proportions, considered ingredients and elegant presentation.
              </p>
              <Link href="/about" className="mt-6 inline-flex min-h-11 items-center gap-3 text-[10px] font-bold uppercase tracking-[0.14em] text-perfume-green hover:text-perfume-goldDeep sm:mt-8 sm:text-xs">
                Discover our story <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
          <div className="relative min-h-[300px] bg-perfume-sand sm:min-h-[420px]">
            <Image src={brandStoryImage.src} alt="" fill sizes="(max-width: 1023px) 100vw, 50vw" className="object-cover" />
            {brandStoryImage.isFallback && (
              <span className="absolute bottom-4 left-4 border border-white/30 bg-perfume-darkGreen/70 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.12em] text-white">
                Temporary editorial image
              </span>
            )}
          </div>
        </div>
      </section>

      <section className="border-y border-perfume-sand bg-white" aria-label="Customer service">
        <div className="mx-auto grid max-w-[1440px] md:grid-cols-3">
          {[
            { icon: PackageCheck, title: "UAE Delivery", text: "Delivery options are shown at checkout." },
            { icon: ShieldCheck, title: "Payment Options", text: "Available payment methods appear during checkout." },
            { icon: Gift, title: "Gift Presentation", text: "Gift options are displayed when available." },
          ].map((item, index) => (
            <div key={item.title} className={`flex gap-4 px-5 py-7 sm:px-8 sm:py-8 ${index > 0 ? "border-t border-perfume-sand md:border-l md:border-t-0" : ""}`}>
              <item.icon className="h-5 w-5 shrink-0 text-perfume-goldDeep" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-bold">{item.title}</h3>
                <p className="mt-1 text-xs leading-5 text-perfume-charcoal/60">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function ProductSection({
  title,
  eyebrow,
  products,
  preview,
}: {
  title: string;
  eyebrow: string;
  products: Product[];
  preview: boolean;
}) {
  const headingId = title.replaceAll(" ", "-").toLowerCase();

  return (
    <section className="bg-white py-16 sm:py-20 lg:py-24" aria-labelledby={headingId}>
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
        <div className="mb-7 flex items-end justify-between sm:mb-9">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-perfume-goldDeep">{eyebrow}</p>
            <h2 id={headingId} className="mt-2 font-cormorant text-4xl sm:mt-3 sm:text-5xl">{title}</h2>
          </div>
          <Link href="/products" className="hidden min-h-11 items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-perfume-green hover:text-perfume-goldDeep sm:flex">
            View All <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {products.length ? (
          <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-9 lg:grid-cols-4 lg:gap-x-6">
            {products.map((product, index) => (
              <ProductCard key={product.id} product={product} index={index} previewMode={preview} />
            ))}
          </div>
        ) : (
          <div className="border border-perfume-sand px-5 py-14 text-center sm:py-16">
            <p className="font-cormorant text-2xl">The collection will appear here.</p>
            <p className="mt-2 text-sm text-perfume-charcoal/60">New fragrances will be shown when available.</p>
          </div>
        )}
      </div>
    </section>
  );
}

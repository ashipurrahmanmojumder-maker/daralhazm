import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/src/lib/db";
import { getSessionUserId } from "@/src/lib/session";
import { isAdmin } from "@/src/lib/isAdmin";
import { productImageOrder } from "@/src/lib/product-gallery-db";
import { productImageAlt } from "@/src/lib/product-media";

export const metadata = { robots: { index: false, follow: false } };

export default async function ProductPreview({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const actor = await getSessionUserId();
  if (!actor) redirect("/auth/login?callbackUrl=%2Fdashboard%2Fproducts");
  if ((await isAdmin(actor)).role !== "ADMIN") notFound();
  const [{ slug }, { lang }] = await Promise.all([params, searchParams]);
  const locale = lang === "ar" ? "ar" : "en";
  const product = await prisma.product.findUnique({
    where: { slug },
    include: { images: { orderBy: productImageOrder } },
  });
  if (!product) notFound();
  const featured = product.images.find(image => image.id === product.featuredGalleryImageId) ??
    product.images[product.featuredImage] ?? product.images[0];
  const images = featured ? [featured, ...product.images.filter(image => image.id !== featured.id)] : [];
  return (
    <section className="mx-auto max-w-5xl space-y-6 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`/dashboard/products/add?slug=${encodeURIComponent(slug)}`}>Edit product</Link>
        <Link href={`?lang=${locale === "ar" ? "en" : "ar"}`} lang={locale === "ar" ? "en" : "ar"}>
          {locale === "ar" ? "English image descriptions" : "أوصاف الصور بالعربية"}
        </Link>
      </div>
      <h1 className="font-cormorant text-4xl">{product.name}</h1>
      <p>Preview · {product.status} · {product.price.toFixed(2)} AED · {product.quantity} in stock</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {images.map((image, index) => (
          <div key={image.id} className="relative aspect-square overflow-hidden rounded-lg bg-perfume-ivory">
            <Image src={image.url} alt={productImageAlt(image, locale, product.name)}
              lang={locale} fill sizes="(max-width: 639px) 100vw, 50vw" priority={index === 0} className="object-cover" />
          </div>
        ))}
      </div>
    </section>
  );
}

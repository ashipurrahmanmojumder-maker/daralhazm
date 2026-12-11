"use client";

import AnalyticsView from "@/src/components/layout/AnalyticsView";
import { useTranslations } from "@/src/i18n/client";
import { useState } from "react";
import type { FormEvent } from "react";
import Link from "@/src/i18n/client";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import { useAuth } from "@/src/hooks/useAuth";
import { useMutation } from "@apollo/client";
import { CREATE_REVIEW } from "@/src/modules/review/reviewType";
import { useProduct, useProducts } from "@/src/hooks/useProducts";
import { useCartStore } from "@/src/store/cartStore";
import { useWishlistStore } from "@/src/store/wishlistStore";
import { catalogFields, type CatalogProduct } from "@/src/lib/product-experience";
import ProductImages from "./ProductImages";
import ProductInfo from "./ProductInfo";
import ImageModal from "./ImageModal";
import ProductCard from "./ProductCard";
import DescriptionTab from "./Tabs/DescriptionTab";

const ProductTabs = dynamic(() => import("./ProductTabs"), {
  loading: () => <p role="status" className="mt-8">Loading product information?</p>,
});

const detailFields = [
  ...catalogFields.filter((f) => f !== "Review {rating}"), "description", "careInstructions", "sku",
  "Review {id rating comment createdAt user{firstName lastName emailVerified}}", "variantOptions {id name values}",
];

export default function ProductDetail({ slug, fixture, fixtures, initialProduct }: { slug: string; initialProduct?: CatalogProduct; fixture?: CatalogProduct; fixtures?: CatalogProduct[] }) {
  const t = useTranslations();
  const preview = fixture !== undefined;
  const query = useProduct(slug, detailFields, !preview);
  const product = fixture ?? query.data ?? initialProduct;
  const relatedQuery = useProducts(catalogFields, !preview && Boolean(product));
  const [imageIndex, setImageIndex] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [variants, setVariants] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState("description");
  const [enlarged, setEnlarged] = useState(false);
  const addItem = useCartStore((state) => state.addItem);
  const wishlist = useWishlistStore();
  const { data: user } = useAuth();
  const [createReview] = useMutation(CREATE_REVIEW);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");

  async function submitReview(event: FormEvent) {
    event.preventDefault();
    if (preview || !product) return;
    if (!user?.id) { toast.error("Sign in to leave a review."); return; }
    if (!rating || !comment.trim()) { toast.error("Add a rating and comment."); return; }
    try {
      await createReview({ variables: { data: { rating, comment, productId: product.id, userId: user.id, slug } } });
      setRating(0);
      setComment("");
      toast.success("Review added");
      void query.refetch();
    } catch {
      toast.error("Couldn’t add your review.");
    }
  }

  if (!product && !preview && query.isLoading) return <div aria-busy="true" role="status" className="mx-auto min-h-[60vh] max-w-[82rem] p-8">{t("Loading fragrance…")}</div>;
  if (!product) return <section className="bg-perfume-ivory px-5 py-20 text-center">
    <h1 className="font-cormorant text-5xl">{query.isError ? "Fragrance details couldn’t load" : "Fragrance unavailable"}</h1>
    {query.isError && <button className="mt-3 min-h-11 underline" onClick={() => void query.refetch()}>{t("Try again")}</button>}
    <Link className="mt-3 flex min-h-11 items-center justify-center underline" href="/products">{t("Browse fragrances")}</Link>
  </section>;

  const imageCount = product.images.length;
  const selected = Math.min(Math.max(imageIndex ?? product.featuredImage ?? 0, 0), Math.max(imageCount - 1, 0));
  const related = (fixtures ?? relatedQuery.data ?? []).filter((item) => item.id !== product.id && item.category === product.category).slice(0, 4);
  const isWishlisted = !preview && wishlist.isInWishlist(product.id);

  return <div className="bg-perfume-ivory text-perfume-charcoal">
    {!preview && <AnalyticsView key={product.id} event="view_item" lines={[{ product, quantity: 1 }]} />}
    <div className="mx-auto max-w-[82rem] px-5 pb-14 pt-5 sm:px-10 sm:pb-20">
      <nav aria-label={t("Breadcrumb")} className="mb-4 flex flex-wrap items-center gap-x-3 text-sm text-perfume-green">
        <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-4">{t("Home")}</Link><span aria-hidden="true">/</span>
        <Link href="/products" className="inline-flex min-h-11 items-center underline underline-offset-4">{t("Fragrances")}</Link><span aria-hidden="true">/</span>
        <span aria-current="page">{product.name}</span>
      </nav>
      {preview && <p className="mb-4 border border-perfume-sand bg-perfume-sandLight px-4 py-2 text-sm font-semibold">{t("Fictional preview product. Not for sale.")}</p>}
      <div className="grid gap-7 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12">
        <ProductImages product={product} selectedImage={selected} setSelectedImage={setImageIndex}
          nextImage={() => setImageIndex((selected + 1) % imageCount)}
          prevImage={() => setImageIndex((selected + imageCount - 1) % imageCount)}
          setIsImageModalOpen={setEnlarged} />
        <ProductInfo product={product} preview={preview} quantity={quantity} setQuantity={setQuantity}
          setVariant={setVariants} selectedVariants={variants} isWishlisted={isWishlisted}
          handleAddToCart={(selectedVariants) => {
            if (preview || quantity < 1 || quantity > product.quantity) return;
            const result = addItem({ ...product, selectedVariants }, quantity);
            toast[result.success ? "success" : "error"](result.message);
          }}
          handleWishlistToggle={() => {
            if (preview) return;
            if (isWishlisted) wishlist.removeItem(product.id);
            else wishlist.addItem(product);
          }} />
      </div>
      {preview ? <section aria-label={t("Fragrance description")} className="mt-8 border-y border-perfume-sand py-4"><DescriptionTab product={product} /></section>
        : <ProductTabs product={product} activeTab={activeTab} setActiveTab={setActiveTab} rating={rating}
          setRating={setRating} hover={hover} setHover={setHover} comment={comment} setComment={setComment} handleSubmit={submitReview} user={user} />}
      {related.length > 0 && <section aria-labelledby="related-heading" className="mt-10 border-t border-perfume-sand pt-8">
        <h2 id="related-heading" className="mb-6 font-cormorant text-4xl font-semibold">{t("More in this collection")}</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">{related.map((item) => <ProductCard key={item.id} product={item} previewMode={preview} />)}</div>
      </section>}
      <ImageModal product={product} selectedImage={selected} isImageModalOpen={enlarged} setIsImageModalOpen={setEnlarged} />
    </div>
  </div>;
}

"use client";

import { trackAnalytics } from "@/src/lib/analytics/browser";
import AnalyticsView from "@/src/components/layout/AnalyticsView";
import { useLocale, useMarketFormat, useTranslations } from "@/src/i18n/client";


import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Link from "@/src/i18n/client";
import { Search } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useLocaleRouter as useRouter } from "@/src/i18n/client";
import { useProducts } from "@/src/hooks/useProducts";
import { useCategories } from "@/src/hooks/useCategories";
import { useQuery } from "@apollo/client";
import { GET_COLLECTIONCONTENT } from "@/src/modules/contentManagment/oparation";
import ProductCard from "@/src/components/product/ProductCard";
import { catalogFields, collectionOptions, filterCatalog, type CatalogProduct } from "@/src/lib/product-experience";

const prices = [
  ["", "Any price"], ["under-100", "Under AED 100"], ["100-300", "AED 100–299.99"],
  ["300-500", "AED 300–500"], ["over-500", "Over AED 500"],
];
const sorts = [
  ["", "Featured"], ["newest", "Newest"], ["price-low", "Lowest price"],
  ["price-high", "Highest price"], ["rating", "Highest rated"],
];
type Category = { id: string; name: string; subcategories: Array<{ id: string; name: string }> };
const control = "min-h-11 w-full rounded-none border border-perfume-sand bg-white px-3 text-sm text-perfume-charcoal focus-visible:outline focus-visible:outline-2 focus-visible:outline-perfume-green";
const filterKeys = ["category", "subcategory", "fragrance", "price", "availability", "search"] as const;

function Select({ label, value, options, onChange }: { label: string; value: string; options: string[][]; onChange: (value: string) => void }) {
  const t = useTranslations();
  return <label className="grid min-w-0 gap-1.5 text-xs font-semibold text-perfume-green">
    {t(label)}<select value={value} className={control} onChange={(event) => onChange(event.target.value)}>
      {options.map(([key, name]) => <option key={key} value={key}>{t(name)}</option>)}
    </select>
  </label>;
}

export default function ProductsClient({ previewProducts, previewCategories, initialProducts }: { previewProducts?: CatalogProduct[]; previewCategories?: Category[]; initialProducts?: CatalogProduct[] }) {
  const t = useTranslations();
  const locale = useLocale();
  const { formatNumber } = useMarketFormat();
  const preview = previewProducts !== undefined;
  const params = useSearchParams();
  const router = useRouter();
  const read = (key: string) => params.get(key) ?? "";
  const search = read("search");
  const category = read("category");
  const fragrance = read("fragrance");
  const [draft, setDraft] = useState(search);
  const [showFilters, setShowFilters] = useState(Boolean(category || fragrance || read("price") || read("availability")));
  useEffect(() => setDraft(search), [search]);

  const catalog = useProducts(catalogFields, !preview);
  const categoryQuery = useCategories(["id", "name", "subcategories{id name}"], !preview);
  const { data } = useQuery(GET_COLLECTIONCONTENT, { fetchPolicy: "cache-first", skip: preview });
  const products = previewProducts ?? catalog.data ?? initialProducts;
  const categories = previewCategories ?? categoryQuery.data ?? [];
  const subcategories = categories.find((entry) => entry.name === category)?.subcategories ?? [];
  const tags = useMemo(() => {
    const unique = new Map<string, string>();
    for (const p of products ?? []) for (const tag of p.tags ?? []) {
      const label = tag.trim();
      if (label && !/^(top|heart|base)\s*:/i.test(label)) unique.set(label.toLowerCase(), label);
    }
    return [...unique.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [products]);
  const sort = read("sort");
  const price = read("price");
  const availability = read("availability");
  const subcategory = read("subcategory");
  const results = filterCatalog(products ?? [], { search, category, subcategory, fragrance, price, availability, sort });
  const hasFilters = filterKeys.some((key) => Boolean(read(key)));
  const loading = !preview && catalog.isLoading && (hasFilters || Boolean(sort) || !initialProducts?.length);
  const failed = !preview && catalog.isError;
  const categoryOptions = [["", "All collections"], ...collectionOptions, ...categories.filter((entry) => !collectionOptions.some(([key, name]) => key === entry.name || name === entry.name) && !collectionOptions.some(([key]) => key === entry.id)).map((entry) => [entry.name, entry.name])];

  function update(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value); else next.delete(key);
    if (key === "category") next.delete("subcategory");
    router.replace(next.size ? "/products?" + next.toString() : "/products", { scroll: false });
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.trim()) trackAnalytics({ event: "search", search_term: "(redacted)" });
    update("search", draft.trim());
  }

  return <div className="min-h-screen bg-perfume-ivory text-perfume-charcoal">
    <section className="border-b border-perfume-sand bg-perfume-green px-5 py-10 text-perfume-ivory sm:px-10 sm:py-14">
      <div className="mx-auto max-w-[82rem]">
        <Link href="/" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">{t("Home")}</Link>
        <h1 className="font-cormorant text-5xl font-semibold leading-[.95] sm:text-7xl">{data?.getCollectionContent?.collectionTitle || t("The Fragrance Collection")}</h1>
        <p className="mt-4 max-w-xl text-sm leading-6 text-perfume-ivory/90">{data?.getCollectionContent?.collectionDesc || t("Explore perfumes, oud, attar, bakhoor and gifts.")}</p>
      </div>
    </section>
    {!preview && !loading && !failed && <AnalyticsView event="view_item_list" lines={results.slice(0, 200).map(product => ({ product, quantity: 1 }))} />}
    <section aria-label={t("Browse fragrances")} className="mx-auto max-w-[82rem] px-5 py-7 sm:px-10 sm:py-11">
      {preview && <p className="mb-5 bg-perfume-sand px-4 py-2 text-sm text-perfume-green">{t("Development preview · Fictional products · Not for sale")}</p>}
      <div className="border border-perfume-sand bg-white/60 p-3 sm:p-5">
        <div className="flex flex-wrap items-end gap-3">
          <form onSubmit={submitSearch} role="search" aria-label={t("Catalog")} className="flex min-w-0 basis-full items-end gap-2 sm:flex-1">
            <label className="grid min-w-0 flex-1 gap-1.5 text-xs font-semibold text-perfume-green">{t("Search fragrances")}              <input type="search" value={draft} onChange={(e) => setDraft(e.target.value)} className={control} placeholder={t("Name or fragrance note")} />
            </label>
            <button type="submit" className="flex h-11 w-11 shrink-0 items-center justify-center bg-perfume-green text-perfume-ivory" aria-label={t("Search catalog")}><Search size={17} aria-hidden="true" /></button>
          </form>
          <div className="min-w-[9rem] flex-1 sm:flex-none"><Select label={t("Sort by")} value={sort} options={sorts} onChange={(v) => update("sort", v)} /></div>
          <button type="button" className="min-h-11 border border-perfume-green px-4 text-sm font-semibold text-perfume-green" aria-expanded={showFilters} aria-controls="catalog-filters" onClick={() => setShowFilters(!showFilters)}>{t("Filters")}</button>
        </div>
        <div id="catalog-filters" hidden={!showFilters} className={showFilters ? "mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5" : ""}>
          <Select label={t("Collection")} value={category} options={categoryOptions} onChange={(v) => update("category", v)} />
          <Select label={t("Fragrance note")} value={fragrance.toLowerCase()} options={[["", "All notes"], ...tags, ...(fragrance && !tags.some(([v]) => v === fragrance.toLowerCase()) ? [[fragrance.toLowerCase(), fragrance]] : [])]} onChange={(v) => update("fragrance", v)} />
          <Select label={t("Price")} value={price} options={prices} onChange={(v) => update("price", v)} />
          {!preview && <Select label={t("Availability")} value={availability} options={[["", "All stock states"], ["in-stock", "In stock"]]} onChange={(v) => update("availability", v)} />}
          {subcategories.length > 0 && <Select label={t("Subcategory")} value={subcategory} options={[["", "All subcategories"], ...subcategories.map((entry) => [entry.name, entry.name])]} onChange={(v) => update("subcategory", v)} />}
        </div>
      </div>
      <div className="my-5 flex min-h-11 flex-wrap items-center justify-between gap-3 text-sm">
        <p role="status">{loading ? t("Loading fragrances…") : failed ? t("Catalog unavailable") : locale === "ar" ? `${t("Matching fragrances")} (${formatNumber(results.length)})` : `${results.length} ${results.length === 1 ? "fragrance" : "fragrances"}`}{fragrance && ` · ${t(fragrance)}`}</p>
        {hasFilters && <Link href="/products" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{t("Clear filters")}</Link>}
      </div>
      {loading ? <div aria-hidden="true" className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="aspect-[4/5] bg-perfume-sandLight motion-safe:animate-pulse" />)}</div>
        : failed || !results.length ? <div className="border border-perfume-sand px-5 py-14 text-center">
          <h2 className="font-cormorant text-4xl">{t(failed ? "The catalog couldn’t load" : hasFilters ? "No matching fragrances" : "No fragrances available yet")}</h2>
          {failed ? <button className="mt-4 min-h-11 underline" onClick={() => void catalog.refetch()}>{t("Try again")}</button> : hasFilters && <Link href="/products" className="mt-4 inline-flex min-h-11 items-center underline">{t("Browse all fragrances")}</Link>}
        </div> : <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 xl:grid-cols-4">{results.map((product, i) => <ProductCard key={product.id} product={product} previewMode={preview} priority={i === 0} />)}</div>}
    </section>
  </div>;
}

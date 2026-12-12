"use client";

import { trackAnalytics } from "@/src/lib/analytics/browser";
import { storefrontPath } from "@/src/i18n/locale";
import LanguageSelector from "./LanguageSelector";
import { useTranslations } from "@/src/i18n/client";
import Link from "@/src/i18n/client";
import { usePathname } from "next/navigation";
import { useLocaleRouter as useRouter } from "@/src/i18n/client";
import { useEffect, useRef, useState } from "react";
import {
  Heart,
  Menu,
  Search,
  ShoppingBag,
  UserRound,
  X,
} from "lucide-react";
import { useCartStore } from "@/src/store/cartStore";
import { useWishlistStore } from "@/src/store/wishlistStore";
import { useAuth } from "@/src/hooks/useAuth";

const primaryNavigation = [
  { name: "Home", href: "/" },
  { name: "Perfumes", href: "/collections/perfumes" },
  { name: "Oud & Attar", href: "/collections/oud-attar" },
  { name: "Bakhoor", href: "/collections/bakhoor" },
];

const secondaryNavigation = [
  { name: "Gift Sets", href: "/collections/gift-sets" },
  { name: "Collections", href: "/products" },
  { name: "Our Story", href: "/about" },
  { name: "Track Order", href: "/track-order" },
];

const iconLinkClass =
  "relative flex h-11 w-11 shrink-0 items-center justify-center text-perfume-charcoal transition-colors hover:text-perfume-gold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-perfume-gold";

export default function Header() {
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const totalItems = useCartStore((state) => state.getTotalItems());
  const wishlistItems = useWishlistStore((state) => state.getTotalItems());
  const { data: user } = useAuth();
  const isAdmin = user?.role === "ADMIN" && user.emailVerified;
  const accountHref = isAdmin ? "/dashboard" : user ? "/account" : "/auth/login";

  useEffect(() => {
    if (!menuOpen) return;

    const firstLink = menuRef.current?.querySelector<HTMLElement>("a");
    firstLink?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const closeMenu = () => {
    setMenuOpen(false);
    menuButtonRef.current?.focus();
  };

  const submitSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const search = query.trim();
    if (!search) return;
    trackAnalytics({ event: "search", search_term: "(redacted)" });
    router.push(`/products?search=${encodeURIComponent(search)}`);
    setSearchOpen(false);
  };

  const isActive = (href: string) => {
    const path = href.split("?")[0];
    return !href.includes("?") && storefrontPath(pathname) === path;
  };

  return (
    <header data-storefront-navigation className="sticky top-0 z-50 border-b border-perfume-sand/70 bg-perfume-ivory/95 backdrop-blur-md">
      <div className="flex h-[30px] items-center justify-center bg-perfume-green px-3 text-center text-[9px] font-semibold uppercase tracking-[0.18em] text-perfume-ivory sm:text-[10px]">
        <Link prefetch={false} href="/delivery" className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">{t("Delivery information for the UAE")}</Link>
      </div>

      <div className="relative mx-auto grid h-14 max-w-[1600px] grid-cols-[88px_minmax(0,1fr)_88px] items-center px-2 sm:h-[76px] sm:px-6 lg:h-[84px] lg:px-8 storefront-nav:flex storefront-nav:justify-between">
        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setMenuOpen(true)}
          className={`${iconLinkClass} col-start-1 row-start-1 justify-self-start storefront-nav:hidden`}
          aria-label={t("Open menu")}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <nav className="hidden min-w-0 flex-1 items-center gap-3 storefront-nav:flex 2xl:gap-5" aria-label={t("Primary")}>
          {primaryNavigation.map((item) => (
            <Link prefetch={false}
              key={item.name}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={`whitespace-nowrap inline-flex min-h-11 items-center text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors focus-visible:outline focus-visible:outline-offset-2 2xl:text-[11px] ${
                isActive(item.href)
                  ? "text-perfume-green underline decoration-perfume-gold decoration-2 underline-offset-8"
                  : "text-perfume-charcoal hover:text-perfume-gold"
              }`}
            >
              {t(item.name)}
            </Link>
          ))}
        </nav>

        <Link prefetch={false}
          href="/"
          translate="no"
          className="relative col-start-2 row-start-1 flex min-h-11 flex-col items-center justify-center justify-self-center text-center leading-none storefront-nav:absolute storefront-nav:left-1/2 storefront-nav:-translate-x-1/2"
          lang="en" dir="ltr"
        >
          <span className="block whitespace-nowrap font-cormorant text-[clamp(0.94rem,4.7vw,1.25rem)] font-semibold tracking-[0.07em] text-perfume-green sm:text-[23px]">
            DAR AL-HAZM
          </span>
          <span className="mt-1 block text-[8px] font-bold uppercase tracking-[0.46em] text-[#72572F]">
            Perfume
          </span>
        </Link>

        <div className="col-start-3 row-start-1 ms-auto flex shrink-0 items-center gap-0 storefront-nav:ms-0">
          <nav className="me-3 hidden items-center gap-3 storefront-nav:flex 2xl:me-5 2xl:gap-4" aria-label={t("More")}>
            {secondaryNavigation.map((item) => (
              <Link prefetch={false}
                key={item.name}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={`whitespace-nowrap inline-flex min-h-11 items-center text-[10px] font-semibold uppercase tracking-[0.07em] transition-colors focus-visible:outline focus-visible:outline-offset-2 2xl:text-[11px] ${
                  isActive(item.href)
                    ? "text-perfume-green underline decoration-perfume-gold decoration-2 underline-offset-8"
                    : "text-perfume-charcoal hover:text-perfume-gold"
                }`}
              >
                {t(item.name)}
              </Link>
            ))}
          </nav>

          <button
            type="button"
            ref={searchButtonRef}
            onClick={() => setSearchOpen((open) => !open)}
            className={iconLinkClass}
            aria-label={searchOpen ? t("Close search") : t("Search fragrances")}
            aria-expanded={searchOpen}
            aria-controls="header-search"
          >
            {searchOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Search className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
          <Link prefetch={false} href="/wishlist" className={`${iconLinkClass} hidden storefront-nav:flex`} aria-label={t("Wishlist") + (wishlistItems ? ` (${wishlistItems})` : "")}>
            <Heart className="h-5 w-5" aria-hidden="true" />
            {wishlistItems > 0 && (
              <span className="absolute end-0.5 top-0.5 min-w-4 bg-perfume-gold px-1 text-center text-[9px] leading-4 text-white">
                {wishlistItems}
              </span>
            )}
          </Link>
          <Link prefetch={false} href="/cart" className={iconLinkClass} aria-label={t("Shopping bag") + (totalItems ? ` (${totalItems})` : "")}>
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            {totalItems > 0 && (
              <span className="absolute end-0.5 top-0.5 min-w-4 bg-perfume-green px-1 text-center text-[9px] leading-4 text-white">
                {totalItems}
              </span>
            )}
          </Link>
          <Link prefetch={false}
            href={accountHref}
            className={`${iconLinkClass} hidden storefront-nav:flex`}
            aria-label={isAdmin ? t("Admin Dashboard") : t("Your account")}
            title={isAdmin ? t("Admin Dashboard") : t("Your account")}
          >
            <UserRound className="h-5 w-5" aria-hidden="true" />
          </Link>
          <div className="hidden storefront-nav:block"><LanguageSelector /></div>
        </div>
      </div>

      {searchOpen && (
        <div id="header-search" className="border-t border-perfume-sand bg-perfume-ivory px-4 py-4">
          <form onSubmit={submitSearch} role="search" aria-label={t("Search site")} onKeyDown={(event) => { if (event.key === "Escape") { setSearchOpen(false); searchButtonRef.current?.focus(); } }} className="mx-auto flex max-w-2xl border-b border-perfume-green">
            <label htmlFor="site-search" className="sr-only">{t("Search fragrances")}</label>
            <input
              id="site-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoFocus
              className="h-12 min-w-0 flex-1 bg-transparent px-2 text-sm outline-none"
              placeholder={t("Search fragrances, oud or gift sets")}
            />
            <button type="submit" className="px-4 text-xs font-bold uppercase tracking-[0.16em] text-perfume-green">{t("Search")}            </button>
          </form>
        </div>
      )}

      {menuOpen && (
        <div className="fixed inset-0 z-[60] storefront-nav:hidden" role="presentation">
          <button
            type="button"
            className="absolute inset-0 bg-perfume-darkGreen/60"
            tabIndex={-1}
            onClick={closeMenu}
            aria-label={t("Close menu")}
          />
          <div
            ref={menuRef}
            id="mobile-navigation"
            role="dialog"
            aria-modal="true"
            aria-label={t("Navigation menu")}
            onKeyDown={(event) => {
              if (event.key !== "Tab") return;
              const focusable = menuRef.current?.querySelectorAll<HTMLElement>(
                'a[href], button:not([disabled])'
              );
              if (!focusable?.length) return;
              const first = focusable[0];
              const last = focusable[focusable.length - 1];
              if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
              } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
              }
            }}
            className="relative h-full w-[min(88vw,360px)] overflow-y-auto bg-perfume-ivory p-6 shadow-2xl"
          >
            <div className="mb-7 flex items-center justify-between border-b border-perfume-sand pb-5">
              <div>
                <span className="block font-cormorant text-lg font-semibold tracking-[0.08em] text-perfume-green">DAR AL-HAZM</span>
                <span className="text-[8px] font-bold uppercase tracking-[0.38em] text-perfume-gold">Perfume</span>
              </div>
              <button
                type="button"
                onClick={closeMenu}
                className="flex h-11 w-11 items-center justify-center"
                aria-label={t("Close menu")}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="mb-3 flex justify-start border-b border-perfume-sand pb-3"><LanguageSelector /></div>
            <nav className="flex flex-col" aria-label={t("Mobile navigation")}>
              {[...primaryNavigation, ...secondaryNavigation].map((item) => (
                <Link prefetch={false}
                  key={item.name}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className="flex min-h-12 items-center border-b border-perfume-sand py-3 text-[12px] font-semibold uppercase tracking-[0.12em] text-perfume-charcoal hover:text-perfume-gold"
                >
                  {t(item.name)}
                </Link>
              ))}
              <Link prefetch={false} href="/wishlist" onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center gap-3 border-b border-perfume-sand py-3 text-[12px] font-semibold uppercase tracking-[0.12em]">
                <Heart className="h-4 w-4" aria-hidden="true" /> {t("Wishlist")}              </Link>
              <Link prefetch={false} href={accountHref} onClick={() => setMenuOpen(false)} className="flex min-h-12 items-center gap-3 py-3 text-[12px] font-semibold uppercase tracking-[0.12em]">
                <UserRound className="h-4 w-4" aria-hidden="true" /> {isAdmin ? t("Admin Dashboard") : t("Account")}
              </Link>
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}

"use client";

import Link, { type LinkProps } from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useMemo, type ComponentProps, type ReactNode } from "react";
import { intlLocale, languagePath, marketPrice, type Locale } from "./locale";
import { translator } from "./messages";

const LocaleContext = createContext<Locale>("en");

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  return useContext(LocaleContext);
}

export function useTranslations() {
  return translator(useLocale());
}

export function useMarketFormat() {
  const locale = useLocale();
  return {
    formatPrice: (value: number) => marketPrice(value, locale),
    formatDate: (value?: string | number | Date) => {
      if (value == null) return "";
      const date = new Date(typeof value === "string" && /^\d{12,}$/.test(value) ? Number(value) : value);
      return Number.isNaN(date.valueOf()) ? "" : new Intl.DateTimeFormat(intlLocale(locale), {
        dateStyle: "medium", timeZone: "Asia/Dubai",
      }).format(date);
    },
    formatNumber: (value: number) => new Intl.NumberFormat(intlLocale(locale)).format(value),
  };
}

export default function LocaleLink(props: ComponentProps<typeof Link>) {
  const locale = useLocale();
  const href: LinkProps["href"] = typeof props.href === "string"
    ? languagePath(locale, props.href)
    : { ...props.href, pathname: props.href.pathname ? languagePath(locale, props.href.pathname) : undefined };
  return <Link {...props} href={href} />;
}

export function useLocaleRouter() {
  const router = useRouter();
  const locale = useLocale();
  return useMemo(() => ({
    ...router,
    push: (href: string, options?: Parameters<typeof router.push>[1]) => router.push(languagePath(locale, href), options),
    replace: (href: string, options?: Parameters<typeof router.replace>[1]) => router.replace(languagePath(locale, href), options),
  }), [router, locale]);
}

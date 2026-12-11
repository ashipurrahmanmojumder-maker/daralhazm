import "server-only";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { pathHeader, type Locale } from "./locale";

export type LocaleParams = { params: Promise<{ locale: string }> };

export async function routeLocale(params: LocaleParams["params"]): Promise<Locale> {
  const { locale } = await params;
  if (locale !== "en" && locale !== "ar") notFound();
  return locale;
}

export async function requestStorefrontPath() {
  return (await headers()).get(pathHeader) || "/";
}

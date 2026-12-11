import type React from "react";
import { LocaleProvider } from "@/src/i18n/client";
import { intlLocale, type Locale } from "@/src/i18n/locale";
import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope, Tajawal } from "next/font/google";
import "@/src/app/globals.css";
import { QueryProvider } from "@/src/providers/QueryProvider";
import { Toaster } from "sonner";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  style: ["normal"],
  variable: "--font-cormorant",
  display: "swap",
  preload: true,
  fallback: ["Georgia", "serif"],
  adjustFontFallback: true,
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-manrope",
  display: "swap",
  preload: true,
  fallback: ["Arial", "system-ui", "sans-serif"],
  adjustFontFallback: true,
});

const tajawal = Tajawal({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "700"],
  variable: "--font-tajawal",
  display: "swap",
  preload: true,
  fallback: ["Georgia", "serif"],
  adjustFontFallback: true,
});

export const documentMetadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_URL ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    process.env.APP_URL ||
    "http://localhost:3000",
  ),
};

export const documentViewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: "#142D25",
  colorScheme: "light",
};

export default function DocumentLayout({
  children, locale,
}: {
  children: React.ReactNode;
  locale: Locale;
}) {
  return (
    <html
      lang={intlLocale(locale)}
      dir={locale === "ar" ? "rtl" : "ltr"}
      className={`${cormorant.variable} ${manrope.variable} ${tajawal.variable}`}
      style={{ scrollBehavior: "smooth" }}
    >
      <body
        className="min-h-screen bg-background text-foreground overflow-x-hidden  antialiased"
      >
        <Toaster position="top-center" richColors />
        <LocaleProvider locale={locale}><QueryProvider>{children}</QueryProvider></LocaleProvider>
      </body>
    </html>
  );
}

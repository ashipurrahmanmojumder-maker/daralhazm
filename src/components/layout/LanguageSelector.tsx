"use client";

import { useLocale } from "@/src/i18n/client";
import { languagePath, localeCookie, storefrontPath } from "@/src/i18n/locale";

export default function LanguageSelector() {
  const locale = useLocale();
  function switchLanguage(target: "en" | "ar") {
    if (target === locale) return;
    const { pathname, search, hash } = window.location;
    const path = storefrontPath(pathname);
    // Keep the same origin so existing sign-in and cart state are shared.
    document.cookie = `${localeCookie}=${target}; Path=/; Max-Age=31536000; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
    window.location.assign(languagePath(target, path + search + hash));
  }
  const control = "min-h-11 min-w-11 rounded-sm px-1 text-sm underline-offset-4 aria-pressed:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
  return (
    <div data-language-selector className="flex gap-1" role="group" aria-label={locale === "ar" ? "لغة الموقع" : "Website language"}>
      <button type="button" onClick={() => switchLanguage("en")} aria-pressed={locale === "en"} aria-label="EN, English" lang="en" className={control}>EN</button>
      <button type="button" onClick={() => switchLanguage("ar")} aria-pressed={locale === "ar"} aria-label="العربية" lang="ar" dir="rtl" className={control + " font-tajawal"}>العربية</button>
    </div>
  );
}

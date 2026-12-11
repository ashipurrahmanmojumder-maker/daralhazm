"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useLocale } from "@/src/i18n/client";
import { observeAnalyticsPage, readConsent, saveConsent } from "@/src/lib/analytics/browser";
import { analyticsPath, deniedConsent } from "@/src/lib/analytics/events";

const labels = {
  en: { title: "Privacy preferences", necessary: "Necessary · always active", analytics: "Analytics", marketing: "Marketing", save: "Save preferences", reject: "Necessary only", saved: "Preferences saved." },
  ar: { title: "تفضيلات الخصوصية", necessary: "ضرورية · مفعّلة دائماً", analytics: "التحليلات", marketing: "التسويق", save: "حفظ التفضيلات", reject: "الضرورية فقط", saved: "تم حفظ التفضيلات." },
};

export default function AnalyticsPreferences() {
  const locale = useLocale();
  const pathname = usePathname();
  const t = labels[locale];
  const [choice, setChoice] = useState(deniedConsent);
  const [saved, setSaved] = useState(false);
  useEffect(() => { setChoice(readConsent()); }, []);
  useEffect(() => { observeAnalyticsPage(); }, [pathname]);

  if (!analyticsPath(pathname)) return null;
  return <div className="bg-perfume-green px-5 py-3 text-sm text-perfume-ivory">
    <details className="mx-auto max-w-[82rem]">
      <summary className="w-fit cursor-pointer underline underline-offset-4">{t.title}</summary>
      <form className="mt-3 flex flex-wrap items-center gap-4" onSubmit={event => {
        event.preventDefault();
        saveConsent(choice);
        observeAnalyticsPage();
        setSaved(true);
      }}>
        <span>{t.necessary}</span>
        <label className="inline-flex gap-2"><input type="checkbox" checked={choice.analytics} onChange={event => {
          setSaved(false);
          setChoice({ ...choice, analytics: event.target.checked });
        }} />{t.analytics}</label>
        <label className="inline-flex gap-2"><input type="checkbox" checked={choice.marketing} onChange={event => {
          setSaved(false);
          setChoice({ ...choice, marketing: event.target.checked });
        }} />{t.marketing}</label>
        <button type="submit" className="min-h-11 underline">{t.save}</button>
        <button type="button" className="min-h-11 underline" onClick={() => {
          setChoice(deniedConsent);
          saveConsent(deniedConsent);
          observeAnalyticsPage();
          setSaved(true);
        }}>{t.reject}</button>
        <span role="status">{saved ? t.saved : ""}</span>
      </form>
    </details>
  </div>;
}

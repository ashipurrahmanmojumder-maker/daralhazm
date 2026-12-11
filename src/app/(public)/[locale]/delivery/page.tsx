import { routeLocale, type LocaleParams } from "@/src/i18n/server";
import { intlLocale } from "@/src/i18n/locale";
import React from "react";
import { prisma } from "@/src/lib/db";
import LegalPageLayout from "@/src/components/LegalPageLayout";

export default async function DeliveryInfoPage({ params }: LocaleParams) {
  const locale = await routeLocale(params);
  let settings = null;
  try {
    settings = await prisma.storeSettings.findFirst();
  } catch (error) {
    console.error("Error fetching settings for delivery page:", error);
  }

  return (
    <LegalPageLayout
      locale={locale}
      title={"Shipping & Delivery Information"}
      lastUpdated={settings?.updatedAt ? new Date(settings.updatedAt).toLocaleDateString(intlLocale(locale), { month: 'long', day: 'numeric', year: 'numeric' }) : undefined}
      content={settings?.shippingPolicy || null}
      storeName={settings?.storeName}
      email={settings?.supportEmail}
      phone={settings?.phoneNumber}
      address={settings?.address}
    />
  );
}

"use client";

import { useTranslations } from "@/src/i18n/client";
import { Product } from "@/src/types";
import { MessageCircle, Leaf, Truck, Star } from "lucide-react";
import DescriptionTab from "./Tabs/DescriptionTab";
import CareTab from "./Tabs/CareTab";
import DeliveryTab from "./Tabs/DeliveryTab";
import ReviewsTab from "./Tabs/ReviewsTab";

interface ProductTabsProps {
  product: Product;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  rating: number;
  setRating: (rating: number) => void;
  hover: number;
  setHover: (hover: number) => void;
  comment: string;
  setComment: (comment: string) => void;
  handleSubmit: (e: React.FormEvent) => void;
  user: any;
}

export default function ProductTabs({
  product,
  activeTab,
  setActiveTab,
  rating,
  setRating,
  hover,
  setHover,
  comment,
  setComment,
  handleSubmit,
  user,
}: ProductTabsProps) {
  const t = useTranslations();
  const tabs = [
    { id: "description", label: "Description", icon: MessageCircle },
    { id: "care", label: "Care Instructions", icon: Leaf },
    { id: "delivery", label: "Delivery Info", icon: Truck },
    {
      id: "reviews",
      label: `${t("Reviews")} (${product.Review?.length || 0})`,
      icon: Star,
    },
  ];

  return (
    <div className="mt-10 border-t border-perfume-sand">
      <div className="">
        <nav className="flex flex-wrap gap-x-6" aria-label={t("Product information")}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors whitespace-nowrap flex items-center gap-2 focus-visible:outline focus-visible:outline-2 ${
                activeTab === tab.id
                  ? "border-luxury-500 text-primary "
                  : "border-transparent text-muted-foreground hover:text-foreground "
              }`}
            >
              <tab.icon className="w-4 h-4" aria-hidden="true" />
              {t(tab.label)}
            </button>
          ))}
        </nav>
      </div>

      <div className="py-8">
          {activeTab === "description" && <DescriptionTab product={product} />}

          {activeTab === "care" && <CareTab product={product} />}

          {activeTab === "delivery" && <DeliveryTab />}

          {activeTab === "reviews" && (
            <ReviewsTab
              product={product}
              rating={rating}
              setRating={setRating}
              hover={hover}
              setHover={setHover}
              comment={comment}
              setComment={setComment}
              handleSubmit={handleSubmit}
              user={user}
            />
          )}
      </div>
    </div>
  );
}

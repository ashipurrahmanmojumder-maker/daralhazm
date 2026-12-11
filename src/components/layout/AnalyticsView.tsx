"use client";

import { useEffect, useRef } from "react";
import { trackItems } from "@/src/lib/analytics/browser";
import type { commerceItems } from "@/src/lib/analytics/events";

export default function AnalyticsView({ event, lines }: {
  event: "view_item_list" | "view_item" | "view_cart" | "begin_checkout";
  lines: Parameters<typeof commerceItems>[0];
}) {
  const last = useRef("");
  useEffect(() => {
    const key = event === "view_item_list" ? lines.map(line => line.product.id).join(",") : event;
    if (key !== last.current && trackItems(event, lines)) last.current = key;
  }, [event, lines]);
  return null;
}

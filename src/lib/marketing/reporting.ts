export const confirmedOrder = { paymentStatus: "PAID", status: { not: "CANCELLED" } } as const;

export function paidOrderAverage(total: number, count: number) {
  return count > 0 ? Math.round(Math.round(total * 100) / count) / 100 : null;
}

export function growthPercent(current: number, previous: number) {
  return previous > 0 ? Number((((current - previous) / previous) * 100).toFixed(1)) : null;
}

// Dubai observes UTC+4 year-round. Include today and compare the same elapsed
// portion of the previous period, even when the server runs in another zone.
export const dayMs = 86_400_000;
export function reportingWindow(days: number, now = new Date()) {
  if (!Number.isInteger(days) || days < 1 || days > 90) throw new Error("Invalid reporting period");
  const offset = 4 * 3_600_000;
  const today = Math.floor((now.getTime() + offset) / dayMs) * dayMs - offset;
  const start = today - (days - 1) * dayMs;
  return {
    todayStart: new Date(today),
    current: { gte: new Date(start), lte: now },
    previous: { gte: new Date(start - days * dayMs), lte: new Date(now.getTime() - days * dayMs) },
  };
}

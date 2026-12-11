export const confirmedOrder = { paymentStatus: "PAID", status: { not: "CANCELLED" } } as const;

export function paidOrderAverage(total: number, count: number) {
  return count > 0 ? Math.round(total * 100 / count) / 100 : null;
}

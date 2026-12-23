export function toAedMinorUnits(amount: number) {
  const minor = Math.round(amount * 100);
  return Number.isSafeInteger(minor) && minor >= 0 && minor <= 99_999_999 &&
    Math.abs(amount * 100 - minor) < 0.000001 ? minor : null;
}

export const minimumStripeAedMinor = 200;

// Mirror the local sale resolver: discount and VAT each round in fils.
// The server still recalculates the sale from current product prices.
export function localSalePreview(
  cart: ReadonlyArray<{ price: number; qty: number }>,
  discountPercent: number,
  cash: string | null,
) {
  let subtotal = 0;
  for (const item of cart) {
    const unit = toAedMinorUnits(item.price);
    if (unit === null || !Number.isSafeInteger(item.qty) || item.qty < 1) return null;
    subtotal += unit * item.qty;
    if (subtotal > 99_999_999) return null;
  }
  const basisPoints = toAedMinorUnits(discountPercent);
  if (basisPoints === null || basisPoints > 10_000) return null;
  const discount = Math.round(subtotal * basisPoints / 10_000);
  const taxable = subtotal - discount;
  const vat = Math.round(taxable * 0.05);
  const total = taxable + vat;
  if (total > 99_999_999) return null;
  const paid = cash === null ? total : cash.trim() ? toAedMinorUnits(Number(cash)) : null;
  return {
    subTotal: subtotal / 100, discountAmount: discount / 100, taxAmount: vat / 100,
    grandTotal: total / 100, changeDue: ((paid ?? 0) - total) / 100,
    canSubmit: cart.length > 0 && paid !== null && paid >= total,
  };
}

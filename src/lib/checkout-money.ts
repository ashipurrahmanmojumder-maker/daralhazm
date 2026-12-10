export function toAedMinorUnits(amount: number) {
  const minor = Math.round(amount * 100);
  return Number.isSafeInteger(minor) && minor >= 0 && minor <= 99_999_999 &&
    Math.abs(amount * 100 - minor) < 0.000001 ? minor : null;
}

export const minimumStripeAedMinor = 200;

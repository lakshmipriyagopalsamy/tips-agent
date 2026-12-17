// Sales tax on an amount in integer cents.
export const TAX_RATE = 0.08;

export function computeTax(amountCents) {
  if (!Number.isInteger(amountCents) || amountCents < 0) {
    throw new RangeError('amountCents must be a non-negative integer');
  }
  return Math.round(amountCents * TAX_RATE);
}

import type { QuotationResponse } from '../quotations/quotation-contracts.ts';
import { unitPriceToMinorUnits } from '../quotations/quotation-money.ts';

export type PersistedQuotationTotal = Pick<QuotationResponse, 'totalAmount'>;

// Persisted totals are authoritative in both real and mock modes.
export function persistedQuotationTotalMinorUnits(
  quotation: PersistedQuotationTotal,
): bigint | null {
  return unitPriceToMinorUnits(quotation.totalAmount);
}

// Portfolio totals may exceed the maximum allowed for one quotation.
export function sumPersistedQuotationTotalsMinorUnits(
  quotations: readonly PersistedQuotationTotal[],
): bigint | null {
  let total = 0n;

  for (const quotation of quotations) {
    const amount = persistedQuotationTotalMinorUnits(quotation);

    if (amount === null) {
      return null;
    }

    total += amount;
  }

  return total;
}

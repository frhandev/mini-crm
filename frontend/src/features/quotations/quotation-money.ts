import type { Item, Quote } from '@/types/quotation';

const MONEY_SCALE = 100n;
const QUANTITY_SCALE = 1000n;
const MAX_QUANTITY_MILLI = 999_999_999n;
const MAX_AMOUNT_MINOR = 99_999_999_999n;

export const MAX_QUANTITY = Number(MAX_QUANTITY_MILLI) / Number(QUANTITY_SCALE);
export const MAX_UNIT_PRICE = Number(MAX_AMOUNT_MINOR) / Number(MONEY_SCALE);

export const QUANTITY_ERROR =
  'Miktar 0,001 ile 999.999,999 arasında ve en fazla 3 ondalık basamaklı olmalıdır.';
export const UNIT_PRICE_ERROR =
  'Birim fiyat 0 ile 999.999.999,99 arasında ve en fazla 2 ondalık basamaklı olmalıdır.';
export const LINE_AMOUNT_ERROR = 'Kalem tutarı 999.999.999,99 ₺ tutarını aşamaz.';
export const QUOTATION_AMOUNT_ERROR = 'Teklif toplamı 999.999.999,99 ₺ tutarını aşamaz.';

type MonetaryItem = Pick<Item, 'quantity' | 'unitPrice'>;

// Parse the decimal representation, never multiply a floating-point value to scale it.
function toScaledInteger(value: unknown, digits: number, limit: bigint): bigint | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;

  const match = /^(\d+)(?:\.(\d+))?$/.exec(String(value));
  if (!match) return null;

  const fraction = match[2] ?? '';
  if (fraction.length > digits) return null;

  const scaled = BigInt(match[1]) * 10n ** BigInt(digits) + BigInt(fraction.padEnd(digits, '0'));
  return scaled <= limit ? scaled : null;
}

export function quantityToMilliUnits(value: unknown): bigint | null {
  const quantity = toScaledInteger(value, 3, MAX_QUANTITY_MILLI);
  return quantity !== null && quantity > 0n ? quantity : null;
}

export function unitPriceToMinorUnits(value: unknown): bigint | null {
  return toScaledInteger(value, 2, MAX_AMOUNT_MINOR);
}

export function isValidQuotationQuantity(value: unknown): boolean {
  return quantityToMilliUnits(value) !== null;
}

export function isValidQuotationUnitPrice(value: unknown): boolean {
  return unitPriceToMinorUnits(value) !== null;
}

export function lineTotalMinorUnits(item: MonetaryItem): bigint | null {
  if (!item || typeof item !== 'object') return null;

  const quantity = quantityToMilliUnits(item.quantity);
  const price = unitPriceToMinorUnits(item.unitPrice);
  if (quantity === null || price === null) return null;

  // Non-negative values: round half up to the nearest kuruş.
  const rounded = (quantity * price + QUANTITY_SCALE / 2n) / QUANTITY_SCALE;
  return rounded <= MAX_AMOUNT_MINOR ? rounded : null;
}

export function quotationTotalMinorUnits(items: readonly MonetaryItem[]): bigint | null {
  let total = 0n;
  for (const item of items) {
    const amount = lineTotalMinorUnits(item);
    if (amount === null) return null;
    total += amount;
    if (total > MAX_AMOUNT_MINOR) return null;
  }
  return total;
}

// Numeric DTO boundary only. The per-quotation limit preserves cent-level resolution.
export function quotationTotalAmount(items: readonly MonetaryItem[]): number | null {
  const amount = quotationTotalMinorUnits(items);
  return amount === null ? null : Number(amount) / Number(MONEY_SCALE);
}

// Portfolio totals are not subject to the single-quotation limit.
export function sumQuotationTotalsMinorUnits(
  quotes: readonly Pick<Quote, 'items'>[],
): bigint | null {
  let total = 0n;
  for (const quote of quotes) {
    const amount = quotationTotalMinorUnits(quote.items);
    if (amount === null) return null;
    total += amount;
  }
  return total;
}

const currencyFormatter = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'TRY',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatMinorUnits(amount: bigint | null): string {
  if (amount === null || amount < 0n) return '—';

  const fraction = String(amount % MONEY_SCALE).padStart(2, '0');
  return currencyFormatter
    .formatToParts(amount / MONEY_SCALE)
    .map((part) => (part.type === 'fraction' ? fraction : part.value))
    .join('');
}

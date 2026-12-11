import { z } from 'zod';

import type { Item, Quote } from '@/types/quotation';
import {
  isValidQuotationQuantity,
  isValidQuotationUnitPrice,
  lineTotalMinorUnits,
  quotationTotalMinorUnits,
  QUANTITY_ERROR,
  UNIT_PRICE_ERROR,
  LINE_AMOUNT_ERROR,
  QUOTATION_AMOUNT_ERROR,
} from './quotation-money.ts';

export const quotationItemSchema = z
  .object({
    description: z.string().trim().min(1, 'Açıklama girin.'),
    quantity: z.number({ error: QUANTITY_ERROR }).refine(isValidQuotationQuantity, QUANTITY_ERROR),
    unitPrice: z
      .number({ error: UNIT_PRICE_ERROR })
      .refine(isValidQuotationUnitPrice, UNIT_PRICE_ERROR),
  })
  .superRefine((item, context) => {
    if (
      isValidQuotationQuantity(item.quantity) &&
      isValidQuotationUnitPrice(item.unitPrice) &&
      lineTotalMinorUnits(item) === null
    ) {
      context.addIssue({ code: 'custom', path: ['unitPrice'], message: LINE_AMOUNT_ERROR });
    }
  });

export const quotationFormSchema = z
  .object({
    customerId: z.string().min(1, 'Bir müşteri seçin.'),
    items: z.array(quotationItemSchema),
  })
  .superRefine((values, context) => {
    if (
      values.items.every((item) => lineTotalMinorUnits(item) !== null) &&
      quotationTotalMinorUnits(values.items) === null
    ) {
      context.addIssue({ code: 'custom', path: ['items'], message: QUOTATION_AMOUNT_ERROR });
    }
  });

export type QuotationFormValues = z.infer<typeof quotationFormSchema>;

export function createEmptyQuotationItem(): Item {
  return { description: '', quantity: 1, unitPrice: 0 };
}

export function getQuotationFormDefaults(quote?: Quote, customerId?: string): QuotationFormValues {
  return {
    customerId: quote?.customerId ?? customerId ?? '',
    items: (quote?.items ?? []).map((item) => ({
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
  };
}

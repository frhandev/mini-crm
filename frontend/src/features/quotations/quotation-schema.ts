import { z } from 'zod';

import type { Item, Quote } from '@/types/quotation';

export const quotationItemSchema = z.object({
  description: z.string().trim().min(1, 'Açıklama girin.'),

  quantity: z
    .number({
      error: 'Geçerli bir miktar girin.',
    })
    .positive("Miktar 0'dan büyük olmalıdır."),

  unitPrice: z
    .number({
      error: 'Geçerli bir birim fiyat girin.',
    })
    .nonnegative('Birim fiyat negatif olamaz.'),
});

export const quotationFormSchema = z.object({
  customerId: z.string().min(1, 'Bir müşteri seçin.'),

  items: z.array(quotationItemSchema),
});

export type QuotationFormValues = z.infer<typeof quotationFormSchema>;

export function createEmptyQuotationItem(): Item {
  return {
    description: '',
    quantity: 1,
    unitPrice: 0,
  };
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

import type { Member } from '@/types/user';
import type { QuotationResponse, QuotationService } from './quotation-contracts.ts';

// Transitional reader for dashboard and customer history; not a server aggregation API.
export async function readQuotationDirectory(
  service: Pick<QuotationService, 'getQuotations'>,
  actor: Member | null,
  customerId?: string,
): Promise<QuotationResponse[]> {
  const quotations: QuotationResponse[] = [];

  for (let page = 1; ; page += 1) {
    const result = await service.getQuotations(actor, {
      customerId,
      page,
      pageSize: 100,
      sortOrder: 'newest',
    });

    quotations.push(...result.items);

    if (page >= result.totalPages) return quotations;
  }
}

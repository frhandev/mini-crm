import type { Member } from '@/types/user';
import { isMissingReadError, startReadRequest } from '../../lib/read-request.ts';
import type { QuotationResponse, QuotationService } from './quotation-contracts.ts';

export type QuotationDetailResult =
  { status: 'success'; quotation: QuotationResponse } | { status: 'missing' } | { status: 'error' };

export function startQuotationDetailRequest(
  service: Pick<QuotationService, 'getQuotationById'>,
  actor: Member | null,
  id: string | undefined,
  onResult: (result: QuotationDetailResult) => void,
): () => void {
  return startReadRequest<QuotationDetailResult>(
    async () =>
      id
        ? { status: 'success', quotation: await service.getQuotationById(actor, id) }
        : { status: 'missing' },
    (error) => (isMissingReadError(error) ? { status: 'missing' } : { status: 'error' }),
    onResult,
  );
}

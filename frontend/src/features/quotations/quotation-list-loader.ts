import type { Member } from '@/types/user';
import { getReadErrorMessage, startReadRequest } from '../../lib/read-request.ts';
import type {
  QuotationListQuery,
  QuotationListResponse,
  QuotationService,
} from './quotation-contracts.ts';

export type QuotationListResult =
  { status: 'success'; data: QuotationListResponse } | { status: 'error'; message: string };

export type QuotationListState = { status: 'loading' } | QuotationListResult;

export function startQuotationListRequest(
  service: Pick<QuotationService, 'getQuotations'>,
  actor: Member | null,
  query: QuotationListQuery,
  onResult: (result: QuotationListResult) => void,
): () => void {
  return startReadRequest<QuotationListResult>(
    async () => ({ status: 'success', data: await service.getQuotations(actor, query) }),
    (error) => ({
      status: 'error',
      message: getReadErrorMessage(error, 'Teklifler yüklenemedi. Lütfen tekrar deneyin.'),
    }),
    onResult,
  );
}

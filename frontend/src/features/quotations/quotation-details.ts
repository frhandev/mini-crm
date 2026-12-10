import type { Member } from '@/types/user';
import { ApiError } from '../../lib/api-error.ts';
import type { QuotationResponse, QuotationService } from './quotation-contracts.ts';

export type QuotationDetailResult =
  | { status: 'success'; quotation: QuotationResponse }
  | { status: 'missing' }
  | { status: 'error' };

export function startQuotationDetailRequest(
  service: Pick<QuotationService, 'getQuotationById'>,
  actor: Member | null,
  id: string | undefined,
  onResult: (result: QuotationDetailResult) => void,
): () => void {
  let active = true;

  async function load() {
    let result: QuotationDetailResult;

    try {
      result = id
        ? { status: 'success', quotation: await service.getQuotationById(actor, id) }
        : { status: 'missing' };
    } catch (error) {
      result =
        error instanceof ApiError && (error.status === 400 || error.status === 404)
          ? { status: 'missing' }
          : { status: 'error' };
    }

    if (active) onResult(result);
  }

  void load();

  return () => {
    active = false;
  };
}

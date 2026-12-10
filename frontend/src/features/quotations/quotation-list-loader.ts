import type { Member } from '@/types/user';

import { ApiError } from '../../lib/api-error.ts';

import type {
  QuotationListQuery,
  QuotationListResponse,
  QuotationService,
} from './quotation-contracts.ts';

export type QuotationListResult =
  | {
      status: 'success';
      data: QuotationListResponse;
    }
  | {
      status: 'error';
      message: string;
    };

export type QuotationListState = { status: 'loading' } | QuotationListResult;

export function startQuotationListRequest(
  service: Pick<QuotationService, 'getQuotations'>,
  actor: Member | null,
  query: QuotationListQuery,
  onResult: (result: QuotationListResult) => void,
): () => void {
  let active = true;

  async function load() {
    let result: QuotationListResult;

    try {
      result = {
        status: 'success',
        data: await service.getQuotations(actor, query),
      };
    } catch (error) {
      const message =
        error instanceof ApiError && error.status === 401
          ? 'Oturum açmanız gerekiyor.'
          : error instanceof ApiError && error.status === 403
            ? 'Bu işlem için yetkiniz bulunmuyor.'
            : 'Teklifler yüklenemedi. Lütfen tekrar deneyin.';

      result = {
        status: 'error',
        message,
      };
    }

    if (active) onResult(result);
  }

  void load();

  return () => {
    active = false;
  };
}

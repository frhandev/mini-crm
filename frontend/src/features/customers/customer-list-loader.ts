import type { Member } from '@/types/user';

import { ApiError } from '../../lib/api-error.ts';
import type {
  CustomerListQuery,
  CustomerListResponse,
  CustomerService,
} from './customer-contracts.ts';

export type CustomerListResult =
  | {
      status: 'success';
      data: CustomerListResponse;
    }
  | {
      status: 'error';
      message: string;
    };

export type CustomerListState = { status: 'loading' } | CustomerListResult;

type CustomerListReader = Pick<CustomerService, 'getCustomers'>;

export function startCustomerListRequest(
  service: CustomerListReader,
  actor: Member | null,
  query: CustomerListQuery,
  onResult: (result: CustomerListResult) => void,
): () => void {
  let active = true;

  async function load() {
    let result: CustomerListResult;

    try {
      const data = await service.getCustomers(actor, query);

      result = {
        status: 'success',
        data,
      };
    } catch (error) {
      const message =
        error instanceof ApiError && (error.status === 401 || error.status === 403)
          ? error.message
          : 'Müşteriler yüklenemedi. Lütfen tekrar deneyin.';

      result = {
        status: 'error',
        message,
      };
    }

    if (active) {
      onResult(result);
    }
  }

  void load();

  return () => {
    active = false;
  };
}

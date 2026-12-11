import type { Member } from '@/types/user';
import { getReadErrorMessage, startReadRequest } from '../../lib/read-request.ts';
import type {
  CustomerListQuery,
  CustomerListResponse,
  CustomerService,
} from './customer-contracts.ts';

export type CustomerListResult =
  { status: 'success'; data: CustomerListResponse } | { status: 'error'; message: string };

export type CustomerListState = { status: 'loading' } | CustomerListResult;

export function startCustomerListRequest(
  service: Pick<CustomerService, 'getCustomers'>,
  actor: Member | null,
  query: CustomerListQuery,
  onResult: (result: CustomerListResult) => void,
): () => void {
  return startReadRequest<CustomerListResult>(
    async () => ({ status: 'success', data: await service.getCustomers(actor, query) }),
    (error) => ({
      status: 'error',
      message: getReadErrorMessage(error, 'Müşteriler yüklenemedi. Lütfen tekrar deneyin.'),
    }),
    onResult,
  );
}

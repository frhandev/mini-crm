import type { Customer } from '@/types/customer';
import type { Member } from '@/types/user';
import type { Quote } from '@/types/quotation';
import { isMissingReadError, startReadRequest } from '../../lib/read-request.ts';
import type { CustomerService } from './customer-contracts.ts';

export type CustomerDetailResult =
  { status: 'success'; customer: Customer } | { status: 'missing' } | { status: 'error' };

export function startCustomerDetailRequest(
  service: Pick<CustomerService, 'getCustomerById'>,
  actor: Member | null,
  id: string | undefined,
  onResult: (result: CustomerDetailResult) => void,
): () => void {
  return startReadRequest<CustomerDetailResult>(
    async () =>
      id
        ? { status: 'success', customer: await service.getCustomerById(actor, id) }
        : { status: 'missing' },
    (error) => (isMissingReadError(error) ? { status: 'missing' } : { status: 'error' }),
    onResult,
  );
}

export function getCustomerQuotationHistory<T extends Quote>(
  quotes: readonly T[],
  customerId: string,
): T[] {
  return quotes
    .filter((quote) => quote.customerId === customerId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id));
}

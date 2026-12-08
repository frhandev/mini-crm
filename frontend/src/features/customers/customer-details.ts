import type { Customer } from '@/types/customer';
import type { Member } from '@/types/user';
import type { Quote } from '@/types/quotation';
import { ApiError } from '../../lib/api-error.ts';
import type { CustomerService } from './customer-contracts.ts';

export type CustomerDetailResult =
  { status: 'success'; customer: Customer } | { status: 'missing' } | { status: 'error' };

export function startCustomerDetailRequest(
  service: Pick<CustomerService, 'getCustomerById'>,
  actor: Member | null,
  id: string | undefined,
  onResult: (result: CustomerDetailResult) => void,
): () => void {
  let active = true;

  async function load() {
    let result: CustomerDetailResult;

    try {
      result = id
        ? {
            status: 'success',
            customer: await service.getCustomerById(actor, id),
          }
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

export function getCustomerQuotationHistory(quotes: readonly Quote[], customerId: string): Quote[] {
  return quotes
    .filter((quote) => quote.customerId === customerId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id));
}

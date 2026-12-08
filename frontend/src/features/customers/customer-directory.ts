import type { Customer } from '@/types/customer';
import type { Member } from '@/types/user';
import type { CustomerService } from './customer-contracts';

// Transitional directory for existing views that accept Customer[].
// Keep the existing service's maximum page size and original seed order.
export async function readCustomerDirectory(
  service: Pick<CustomerService, 'getCustomers'>,
  actor: Member | null,
): Promise<Customer[]> {
  const customers: Customer[] = [];

  for (let page = 1; ; page += 1) {
    const result = await service.getCustomers(actor, {
      page,
      pageSize: 100,
      sortOrder: 'oldest',
    });

    customers.push(...result.items);

    if (page >= result.totalPages) return customers;
  }
}

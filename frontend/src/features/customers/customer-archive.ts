import type { Customer } from '@/types/customer';
import type { Member } from '@/types/user';

import { ApiError } from '../../lib/api-error.ts';
import type { CustomerService } from './customer-contracts.ts';

export function canArchiveCustomer(actor: Member | null, customer: Customer): boolean {
  return actor?.active === true && actor.admin === true && !customer.isArchived;
}

export async function archiveCustomerRecord(
  service: Pick<CustomerService, 'archiveCustomer'>,
  actor: Member | null,
  customer: Customer,
): Promise<Customer> {
  // The service is authoritative;
  // do not change the UI snapshot before success.
  await service.archiveCustomer(actor, customer.id);

  return {
    ...customer,
    isArchived: true,
  };
}

export function getCustomerArchiveError(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 400:
        return 'Geçersiz müşteri kimliği.';

      case 401:
        return 'Oturum açmanız gerekiyor.';

      case 403:
        return 'Bu işlem için yönetici yetkisi gerekir.';

      case 404:
        return 'Müşteri bulunamadı.';
    }
  }

  return 'Müşteri arşivlenemedi. Lütfen tekrar deneyin.';
}

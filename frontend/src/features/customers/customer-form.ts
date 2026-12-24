import type { Customer } from '@/types/customer';
import type { Member } from '@/types/user';
import { ApiError } from '../../lib/api-error.ts';
import type { CreateCustomerRequest, CustomerService } from './customer-contracts.ts';

export function getCustomerFormValues(customer?: CreateCustomerRequest): CreateCustomerRequest {
  return {
    name: customer?.name ?? '',
    companyName: customer?.companyName ?? '',
    email: customer?.email ?? '',
    phone: customer?.phone ?? '',
  };
}

export function saveCustomerForm(
  service: Pick<CustomerService, 'createCustomer' | 'updateCustomer'>,
  actor: Member | null,
  customerId: string | undefined,
  values: CreateCustomerRequest,
  etag?: string,
): Promise<Customer> {
  const input = getCustomerFormValues(values);

  return customerId === undefined
    ? service.createCustomer(actor, input)
    : service.updateCustomer(actor, customerId, input, etag);
}

export function getCustomerFormError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 412 || error.status === 428) {
      return 'Kayıt değişti. Değişikliklerinizi kopyalayıp sayfayı yenileyin.';
    }

    if (error.status === 404) {
      return 'Müşteri bulunamadı.';
    }

    if (error.status === 400 || error.status === 401 || error.status === 403) {
      return error.message;
    }
  }

  return 'Müşteri kaydedilemedi. Lütfen tekrar deneyin.';
}

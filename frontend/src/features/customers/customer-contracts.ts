import type { Customer } from '@/types/customer';
import type { PaginatedResponse } from '@/types/pagination';
import type { Member } from '@/types/user';

export type CreateCustomerRequest = Pick<Customer, 'name' | 'companyName' | 'email' | 'phone'>;

export type UpdateCustomerRequest = CreateCustomerRequest;

export type CustomerSortOrder = 'newest' | 'oldest';

export type CustomerListQuery = {
  search?: string;
  isArchived?: boolean;
  page?: number;
  pageSize?: number;
  // Mock-only proposal until the HTTP sorting convention is approved (OD-08).
  sortOrder?: CustomerSortOrder;
};

export type CustomerListResponse = PaginatedResponse<Customer>;

export interface CustomerService {
  getCustomers(actor: Member | null, query?: CustomerListQuery): Promise<CustomerListResponse>;
  getCustomerById(actor: Member | null, id: string): Promise<Customer>;
  createCustomer(actor: Member | null, input: CreateCustomerRequest): Promise<Customer>;
  updateCustomer(actor: Member | null, id: string, input: UpdateCustomerRequest): Promise<Customer>;
  archiveCustomer(actor: Member | null, id: string): Promise<void>;
}

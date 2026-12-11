import type { Item, Quote, Status } from '@/types/quotation';
import type { Member } from '@/types/user';
import type { PaginatedResponse } from '@/types/pagination';

export type CreateQuotationRequest = {
  customerId: string;
  items: Item[];
};

export type UpdateQuotationRequest = CreateQuotationRequest;
export type ChangeQuotationStatusRequest = { status: Status };

export type QuotationSortOrder = 'newest' | 'oldest';

export type QuotationListQuery = {
  search?: string;
  status?: Status;
  customerId?: string;
  page?: number;
  pageSize?: number;
  // Mock-only ordering proposal (OD-08).
  sortOrder?: QuotationSortOrder;
};

// Mock MVP: TRY, rounded line totals, two monetary decimal places.
// Production OD-06 approval and backend decimal enforcement remain pending.
export type QuotationResponse = Quote & { totalAmount: number };
export type QuotationListResponse = PaginatedResponse<QuotationResponse>;

export interface QuotationService {
  getQuotations(actor: Member | null, query?: QuotationListQuery): Promise<QuotationListResponse>;
  getQuotationById(actor: Member | null, id: string): Promise<QuotationResponse>;
  createQuotation(actor: Member | null, input: CreateQuotationRequest): Promise<QuotationResponse>;
  updateQuotation(
    actor: Member | null,
    id: string,
    input: UpdateQuotationRequest,
  ): Promise<QuotationResponse>;
  changeQuotationStatus(
    actor: Member | null,
    id: string,
    input: ChangeQuotationStatusRequest,
  ): Promise<QuotationResponse>;
}

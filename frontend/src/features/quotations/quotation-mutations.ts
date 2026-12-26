import type { Customer } from '@/types/customer';
import type { Item, Quote, Status } from '@/types/quotation';
import type { Member } from '@/types/user';
import type { Scenario } from '@/preview/types';
import { ApiError } from '../../lib/api-error.ts';
import { QuotationWriteOutcomeUnknownError } from './http-quotations.ts';
import type { QuotationResponse, QuotationService } from './quotation-contracts.ts';
import { isValidQuotationItem, toCreateQuotationRequest } from './quotation-creation.ts';
import { quotationTotalMinorUnits } from './quotation-money.ts';

export type QuotationMutationResult =
  { status: 'preview' } | { status: 'updated'; quotation: QuotationResponse };

export function getAllowedQuotationTransitions(status: Status): Status[] {
  switch (status) {
    case 'Draft':
      return ['Sent'];
    case 'Sent':
      return ['Accepted', 'Rejected'];
    default:
      return [];
  }
}

// UI guidance only: the service independently validates current persisted state.
export function getQuotationTransitionError(
  quote: Quote,
  customer: Pick<Customer, 'isArchived'>,
  target: Status,
): string | undefined {
  if (!getAllowedQuotationTransitions(quote.status).includes(target)) {
    return 'Bu durum geçişine izin verilmiyor.';
  }

  if (target === 'Sent') {
    if (!quote.items.length) {
      return 'Boş taslak gönderilemez. Önce en az bir teklif kalemi ekleyin.';
    }
    if (customer.isArchived) {
      return 'Arşivlenen müşterinin taslağı gönderilemez. Önce aktif bir müşteri seçin.';
    }
    if (
      !quote.items.every(isValidQuotationItem) ||
      quotationTotalMinorUnits(quote.items) === null
    ) {
      return 'Teklif kalemlerini ve tutarını kontrol edin.';
    }
  }

  return undefined;
}

export async function saveDraftQuotation(
  service: Pick<QuotationService, 'updateQuotation'>,
  actor: Member | null,
  scenario: Scenario,
  id: string,
  customerId: string,
  items: readonly Item[],
  etag?: string,
): Promise<QuotationMutationResult> {
  if (scenario !== 'normal') return { status: 'preview' };

  const input = toCreateQuotationRequest(customerId, items);
  const quotation =
    etag === undefined
      ? await service.updateQuotation(actor, id, input)
      : await service.updateQuotation(actor, id, input, etag);
  return { status: 'updated', quotation };
}

export async function saveQuotationStatus(
  service: Pick<QuotationService, 'changeQuotationStatus'>,
  actor: Member | null,
  scenario: Scenario,
  id: string,
  target: Status,
  etag?: string,
): Promise<QuotationMutationResult> {
  if (scenario !== 'normal') return { status: 'preview' };

  const input = { status: target };
  const quotation =
    etag === undefined
      ? await service.changeQuotationStatus(actor, id, input)
      : await service.changeQuotationStatus(actor, id, input, etag);
  return { status: 'updated', quotation };
}

export function getQuotationMutationError(error: unknown, operation: 'update' | 'status'): string {
  if (error instanceof QuotationWriteOutcomeUnknownError) return error.message;

  if (error instanceof ApiError) {
    switch (error.status) {
      case 400:
        return operation === 'update'
          ? 'Teklif bilgilerini kontrol edin.'
          : 'Teklif kalemlerini ve durumunu kontrol edin.';
      case 401:
        return 'Oturum açmanız gerekiyor.';
      case 403:
        return 'Bu işlem için yetkiniz bulunmuyor.';
      case 404:
        return 'Teklif veya müşteri bulunamadı.';
      case 409:
        return 'Teklif veya müşteri durumu bu işleme izin vermiyor. Güncel kaydı kontrol edin.';
      case 412:
        return 'Teklif başka bir işlem tarafından değiştirildi. Güncel kaydı yeniden yükleyin.';
      case 428:
        return 'Teklifi yeniden yükleyin.';
    }
  }

  return operation === 'update'
    ? 'Teklif güncellenemedi. Lütfen tekrar deneyin.'
    : 'Teklif durumu güncellenemedi. Lütfen tekrar deneyin.';
}

export function requiresQuotationReload(error: unknown): boolean {
  return error instanceof ApiError && [404, 409, 412, 428].includes(error.status);
}

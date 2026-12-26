import type { Customer } from '@/types/customer';
import type { Member } from '@/types/user';
import type { Item } from '@/types/quotation';
import type { Scenario } from '@/preview/types';

import { ApiError } from '../../lib/api-error.ts';
import {
  QuotationCreateConflictError,
  QuotationWriteOutcomeUnknownError,
} from './http-quotations.ts';
import { lineTotalMinorUnits } from './quotation-money.ts';

import type {
  CreateQuotationRequest,
  QuotationResponse,
  QuotationService,
} from './quotation-contracts.ts';

export type QuotationCreationResult =
  { status: 'preview' } | { status: 'created'; quotation: QuotationResponse };

export function getQuotationCustomerError(
  customers: readonly Customer[],
  customerId: string,
): string | undefined {
  if (!customerId) {
    return 'Bir müşteri seçin.';
  }

  const customer = customers.find((record) => record.id === customerId);

  if (!customer) {
    return 'Müşteri bulunamadı.';
  }

  if (customer.isArchived) {
    return 'Arşivlenen müşteriler için teklif oluşturulamaz.';
  }

  return undefined;
}

export function isValidQuotationItem(item: Item): boolean {
  return (
    typeof item.description === 'string' &&
    item.description.trim().length > 0 &&
    lineTotalMinorUnits(item) !== null
  );
}

export function toCreateQuotationRequest(
  customerId: string,
  items: readonly Item[],
): CreateQuotationRequest {
  return {
    customerId,

    items: items.map((item) => ({
      description: item.description.trim(),
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
  };
}

export async function saveNewQuotation(
  service: Pick<QuotationService, 'createQuotation'>,
  actor: Member | null,
  scenario: Scenario,
  customerId: string,
  items: readonly Item[],
): Promise<QuotationCreationResult> {
  if (scenario !== 'normal') {
    return { status: 'preview' };
  }

  const input = toCreateQuotationRequest(customerId, items);

  const quotation = await service.createQuotation(actor, input);

  return {
    status: 'created',
    quotation,
  };
}

export function getQuotationCreationError(error: unknown): string {
  if (
    error instanceof QuotationWriteOutcomeUnknownError ||
    error instanceof QuotationCreateConflictError
  ) {
    return error.message;
  }

  if (error instanceof ApiError) {
    switch (error.status) {
      case 400:
        return 'Teklif bilgilerini kontrol edin.';

      case 401:
        return 'Oturum açmanız gerekiyor.';

      case 403:
        return 'Bu işlem için yetkiniz bulunmuyor.';

      case 404:
        return 'Müşteri bulunamadı.';

      case 409:
        return 'Arşivlenen müşteriler için teklif oluşturulamaz.';
    }
  }

  return 'Teklif kaydedilemedi. Lütfen tekrar deneyin.';
}

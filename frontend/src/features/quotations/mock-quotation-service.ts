import { customerService as directory } from '../customers/customer-service.ts';

import type { Item, Quote, Status } from '@/types/quotation';
import type { Member } from '@/types/user';
import { ApiError } from '../../lib/api-error.ts';
import type { CustomerService } from '../customers/customer-contracts.ts';
import { customerService } from '../customers/mock-customer-service.ts';
import { quotationSeed } from './quotation-seed.ts';
import {
  isValidQuotationQuantity,
  isValidQuotationUnitPrice,
  lineTotalMinorUnits,
  quotationTotalAmount,
  QUOTATION_AMOUNT_ERROR,
} from './quotation-money.ts';
import type {
  CreateQuotationRequest,
  QuotationResponse,
  QuotationService,
} from './quotation-contracts.ts';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES: readonly Status[] = ['Draft', 'Sent', 'Accepted', 'Rejected'];

function requireActor(actor: Member | null): Member {
  if (!actor || actor.active !== true) {
    throw new ApiError(401, 'Oturum açmanız gerekiyor.');
  }
  return actor;
}

function normalizeId(id: unknown): string {
  if (typeof id !== 'string' || !UUID_PATTERN.test(id)) {
    throw new ApiError(400, 'Geçersiz kayıt kimliği.');
  }
  return id.toLowerCase();
}

function isStatus(value: unknown): value is Status {
  return STATUSES.some((status) => status === value);
}

function copyQuote(quote: Quote): Quote {
  return { ...quote, items: quote.items.map((item) => ({ ...item })) };
}

function totalAmount(items: readonly Item[]): number {
  const total = quotationTotalAmount(items);
  if (total === null) {
    throw new ApiError(400, QUOTATION_AMOUNT_ERROR);
  }
  return total;
}

function toResponse(quote: Quote): QuotationResponse {
  return { ...copyQuote(quote), totalAmount: totalAmount(quote.items) };
}

function normalizeItems(items: unknown): Item[] {
  if (!Array.isArray(items)) {
    throw new ApiError(400, 'Geçersiz teklif kalemleri.');
  }
  const result = Array.from(items, (item: unknown): Item => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new ApiError(400, 'Geçersiz teklif kalemi.');
    }
    const { description, quantity, unitPrice } = item as Partial<Item>;
    if (
      typeof description !== 'string' ||
      !description.trim() ||
      typeof quantity !== 'number' ||
      !isValidQuotationQuantity(quantity) ||
      typeof unitPrice !== 'number' ||
      !isValidQuotationUnitPrice(unitPrice) ||
      lineTotalMinorUnits({ quantity, unitPrice }) === null
    ) {
      throw new ApiError(400, 'Geçersiz teklif kalemi.');
    }
    return {
      description: description.trim(),
      quantity,
      unitPrice: unitPrice === 0 ? 0 : unitPrice,
    };
  });
  totalAmount(result);
  return result;
}

function normalizeInput(input: CreateQuotationRequest): CreateQuotationRequest {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ApiError(400, 'Geçersiz teklif bilgileri.');
  }
  return { customerId: normalizeId(input.customerId), items: normalizeItems(input.items) };
}

export function createMockQuotationService(
  customers: Pick<CustomerService, 'getCustomerById'> = customerService,
  seed: readonly Quote[] = quotationSeed,
): QuotationService {
  const store = new Map(seed.map((quote) => [quote.id, copyQuote(quote)]));

  function findQuotation(id: string): Quote {
    const quote = store.get(normalizeId(id));
    if (!quote) throw new ApiError(404, 'Teklif bulunamadı.');
    return quote;
  }

  async function requireEligibleCustomer(actor: Member, id: string): Promise<void> {
    const customer = await customers.getCustomerById(actor, id);
    if (customer.isArchived) {
      throw new ApiError(409, 'Arşivlenen müşteri için bu işlem yapılamaz.');
    }
  }

  function requireDraft(quote: Quote): void {
    if (quote.status !== 'Draft') {
      throw new ApiError(409, 'Yalnızca taslak teklifler düzenlenebilir.');
    }
  }

  function requireUnchanged(quote: Quote): void {
    if (store.get(quote.id) !== quote) {
      throw new ApiError(409, 'Teklif değişti. Lütfen yeniden yükleyin.');
    }
  }

  function nextReference(year: number): string {
    const prefix = `QUO-${year}-`;
    let max = 0;
    for (const quote of store.values()) {
      if (!quote.reference.startsWith(prefix)) continue;
      const suffix = quote.reference.slice(prefix.length);
      if (/^\d+$/.test(suffix)) max = Math.max(max, Number(suffix));
    }
    if (!Number.isSafeInteger(max + 1)) {
      throw new ApiError(500, 'Teklif numarası oluşturulamadı.');
    }
    return prefix + String(max + 1).padStart(4, '0');
  }

  return {
    async getQuotations(actor, query = {}) {
      requireActor(actor);
      if (!query || typeof query !== 'object' || Array.isArray(query)) {
        throw new ApiError(400, 'Geçersiz liste sorgusu.');
      }
      const {
        search = '',
        status,
        customerId,
        page = 1,
        pageSize = 20,
        sortOrder = 'newest',
      } = query;
      if (
        typeof search !== 'string' ||
        (status !== undefined && !isStatus(status)) ||
        !Number.isSafeInteger(page) ||
        page < 1 ||
        !Number.isSafeInteger(pageSize) ||
        pageSize < 1 ||
        pageSize > 100 ||
        (sortOrder !== 'newest' && sortOrder !== 'oldest')
      ) {
        throw new ApiError(400, 'Geçersiz liste parametreleri.');
      }
      const filterId = customerId === undefined ? undefined : normalizeId(customerId);
      const term = search.trim().toUpperCase();
      const matching = [...store.values()]
        .filter(
          (q) =>
            (status === undefined || q.status === status) &&
            (filterId === undefined || q.customerId === filterId) &&
            q.reference.toUpperCase().includes(term),
        )
        .sort((a, b) => {
          const difference = Date.parse(a.createdAt) - Date.parse(b.createdAt);
          return (sortOrder === 'newest' ? -difference : difference) || a.id.localeCompare(b.id);
        });
      const totalCount = matching.length;
      const totalPages = Math.ceil(totalCount / pageSize);
      const items =
        page > totalPages
          ? []
          : matching.slice((page - 1) * pageSize, page * pageSize).map(toResponse);
      return { items, page, pageSize, totalCount, totalPages };
    },

    async getQuotationById(actor, id) {
      requireActor(actor);
      return toResponse(findQuotation(id));
    },

    async createQuotation(actor, input) {
      const member = requireActor(actor);
      const fields = normalizeInput(input);
      await requireEligibleCustomer(member, fields.customerId);
      const now = new Date();
      const quote: Quote = {
        ...fields,
        id: crypto.randomUUID(),
        reference: nextReference(now.getUTCFullYear()),
        createdAt: now.toISOString(),
        status: 'Draft',
      };
      store.set(quote.id, quote);
      return toResponse(quote);
    },

    async updateQuotation(actor, id, input) {
      const member = requireActor(actor);
      const existing = findQuotation(id);
      requireDraft(existing);
      const fields = normalizeInput(input);
      await requireEligibleCustomer(member, fields.customerId);
      requireUnchanged(existing);
      const updated: Quote = { ...existing, ...fields };
      store.set(existing.id, updated);
      return toResponse(updated);
    },

    async changeQuotationStatus(actor, id, input) {
      const member = requireActor(actor);
      if (!input || typeof input !== 'object' || Array.isArray(input) || !isStatus(input.status)) {
        throw new ApiError(400, 'Geçersiz teklif durumu.');
      }
      const existing = findQuotation(id);
      const target = input.status;
      const sending = existing.status === 'Draft' && target === 'Sent';
      const deciding =
        existing.status === 'Sent' && (target === 'Accepted' || target === 'Rejected');
      if (!sending && !deciding) {
        throw new ApiError(409, 'Bu durum geçişine izin verilmiyor.');
      }
      if (sending) {
        if (existing.items.length === 0) {
          throw new ApiError(409, 'Teklif en az bir kalem içermelidir.');
        }
        normalizeItems(existing.items);
        await requireEligibleCustomer(member, existing.customerId);
        requireUnchanged(existing);
      }
      const updated: Quote = { ...existing, status: target };
      store.set(existing.id, updated);
      return toResponse(updated);
    },
  };
}

// UI integration in Tasks 21–26 uses this single shared instance.
export const quotationService = createMockQuotationService(
  directory,
  directory === customerService ? quotationSeed : [],
);

import { ApiError } from '../../lib/api-error.ts';
import { AuthApiError, csrfToken } from '../auth/auth-api.ts';

import type {
  CreateQuotationRequest,
  QuotationResponse,
  QuotationService,
} from './quotation-contracts.ts';

const BASE_PATH = '/api/quotations';

const UUID_PATTERN = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

const EMPTY_UUID = '00000000-0000-0000-0000-000000000000';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH';

export class QuotationWriteOutcomeUnknownError extends Error {
  constructor() {
    super('İşlem sonucu doğrulanamadı. Tekrar kaydetmeden önce teklif listesini kontrol edin.');
    this.name = 'QuotationWriteOutcomeUnknownError';
  }
}

export class QuotationCreateConflictError extends ApiError {
  constructor() {
    super(409, 'Teklif oluşturulamadı. Müşterinin durumunu ve teklif listesini kontrol edin.');
  }
}

function validateId(id: string): void {
  if (!UUID_PATTERN.test(id) || id === EMPTY_UUID) {
    throw new ApiError(400, 'Geçersiz kayıt kimliği.');
  }
}

function quotationPath(id: string): string {
  validateId(id);

  return '/' + id;
}

function isStrongQuotationETag(tag: string): boolean {
  const version = tag.slice(1, -1);

  return (
    tag.startsWith('"') &&
    tag.endsWith('"') &&
    UUID_PATTERN.test(version) &&
    version !== EMPTY_UUID &&
    version === version.toLowerCase()
  );
}

function requireETag(etag?: string): string {
  if (!etag) {
    throw new ApiError(428, 'Teklifi yeniden yükleyin.');
  }

  if (!isStrongQuotationETag(etag)) {
    throw new ApiError(400, 'Geçersiz teklif sürümü.');
  }

  return etag;
}

function notifySessionExpired(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('crm:expired'));
  }
}

function toWritePayload(input: CreateQuotationRequest) {
  validateId(input.customerId);

  return {
    customerId: input.customerId,

    items: input.items.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
  };
}

function throwHttpError(status: number): never {
  switch (status) {
    case 400:
      throw new ApiError(400, 'Teklif bilgilerini kontrol edin.');

    case 401:
      notifySessionExpired();

      throw new ApiError(401, 'Oturumunuz sona erdi.');

    case 403:
      throw new ApiError(403, 'Bu işlem için yetkiniz yok.');

    case 404:
      throw new ApiError(404, 'Kayıt bulunamadı.');

    case 409:
      throw new ApiError(409, 'Teklif mevcut durumunda değiştirilemez.');

    case 412:
      throw new ApiError(412, 'Teklif başka bir işlem tarafından değiştirildi.');

    case 428:
      throw new ApiError(428, 'Teklifi yeniden yükleyin.');

    default:
      throw new ApiError(500, 'İşlem başarısız.');
  }
}

async function request(
  suffix: string,
  method: HttpMethod = 'GET',
  data?: unknown,
  etag?: string,
): Promise<Response> {
  const headers = new Headers();

  if (method !== 'GET') {
    try {
      const token = await csrfToken();

      if (typeof token !== 'string' || !token.trim()) {
        throw new ApiError(500, 'Güvenlik doğrulaması başarısız.');
      }

      headers.set('X-CSRF-TOKEN', token);
    } catch (error) {
      if (error instanceof AuthApiError) {
        throwHttpError(error.status);
      }

      throw error;
    }
  }

  if (etag !== undefined) {
    headers.set('If-Match', etag);
  }

  let body: string | undefined;

  if (data !== undefined) {
    headers.set('Content-Type', 'application/json');

    body = JSON.stringify(data);
  }

  let response: Response;

  try {
    response = await fetch(BASE_PATH + suffix, {
      method,
      headers,
      body,
      credentials: 'same-origin',
      cache: 'no-store',
    });
  } catch (error) {
    if (method !== 'GET') throw new QuotationWriteOutcomeUnknownError();
    throw error;
  }

  if (method !== 'GET' && response.status >= 500) {
    throw new QuotationWriteOutcomeUnknownError();
  }

  if (method === 'POST' && response.status === 409) {
    throw new QuotationCreateConflictError();
  }

  if (!response.ok) {
    throwHttpError(response.status);
  }

  return response;
}

async function readVersionedQuotation(response: Response): Promise<QuotationResponse> {
  const etag = response.headers.get('ETag');

  if (!etag || !isStrongQuotationETag(etag)) {
    throw new ApiError(500, 'Teklif sürümü alınamadı.');
  }

  const quotation: QuotationResponse = await response.json();

  if (
    !quotation ||
    !UUID_PATTERN.test(quotation.id) ||
    !UUID_PATTERN.test(quotation.customerId) ||
    typeof quotation.reference !== 'string' ||
    typeof quotation.createdAt !== 'string' ||
    !['Draft', 'Sent', 'Accepted', 'Rejected'].includes(quotation.status) ||
    !Array.isArray(quotation.items) ||
    !Number.isFinite(quotation.totalAmount)
  ) {
    throw new ApiError(500, 'Teklif bilgileri alınamadı.');
  }

  return {
    ...quotation,
    etag,
  };
}

async function readWriteResult(response: Response): Promise<QuotationResponse> {
  try {
    return await readVersionedQuotation(response);
  } catch {
    throw new QuotationWriteOutcomeUnknownError();
  }
}

export const httpQuotations: QuotationService = {
  async getQuotations(_, query = {}) {
    if (query.customerId !== undefined) {
      validateId(query.customerId);
    }

    const params = new URLSearchParams();

    for (const key of [
      'search',
      'status',
      'customerId',
      'page',
      'pageSize',
      'sortOrder',
    ] as const) {
      const value = query[key];

      if (value !== undefined) {
        params.set(key, String(value));
      }
    }

    const suffix = params.size ? '?' + params.toString() : '';

    const response = await request(suffix);

    return response.json();
  },

  async getQuotationById(_, id) {
    const response = await request(quotationPath(id));

    return readVersionedQuotation(response);
  },

  async createQuotation(_, input) {
    const payload = toWritePayload(input);

    const response = await request('', 'POST', payload);

    return readWriteResult(response);
  },

  async updateQuotation(_, id, input, etag) {
    const path = quotationPath(id);
    const version = requireETag(etag);
    const payload = toWritePayload(input);

    const response = await request(path, 'PUT', payload, version);

    return readWriteResult(response);
  },

  async changeQuotationStatus(_, id, input, etag) {
    const path = quotationPath(id);
    const version = requireETag(etag);

    const response = await request(
      path + '/status',
      'PATCH',
      {
        status: input.status,
      },
      version,
    );

    return readWriteResult(response);
  },
};

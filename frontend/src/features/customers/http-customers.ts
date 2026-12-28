import type { Customer } from '@/types/customer';

import { ApiError } from '../../lib/api-error.ts';

import {
  isUuid,
  invalidResponse,
  parseCustomer,
  parsePage,
  readJson,
} from '../../lib/api-response.ts';

import { AuthApiError, csrfToken } from '../auth/auth-api.ts';

import type { CustomerService, CreateCustomerRequest } from './customer-contracts.ts';

function path(id: string): string {
  if (!isUuid(id)) {
    throw new ApiError(400, 'Geçersiz müşteri.');
  }

  return '/' + id;
}

function expireSession(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('crm:expired'));
  }
}

async function request(
  suffix: string,
  method = 'GET',
  data?: CreateCustomerRequest,
  tag?: string,
): Promise<Response> {
  const headers = new Headers();

  if (method !== 'GET') {
    try {
      headers.set('X-CSRF-TOKEN', await csrfToken());
    } catch (error) {
      if (error instanceof AuthApiError && error.status === 401) {
        expireSession();

        throw new ApiError(401, 'Oturumunuz sona erdi.');
      }

      throw error;
    }
  }

  if (tag) {
    headers.set('If-Match', tag);
  }

  let body: string | undefined;

  if (data) {
    const { name, companyName, email, phone } = data;

    body = JSON.stringify({
      name,
      companyName,
      email,
      phone,
    });

    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch('/api/customers' + suffix, {
    method,
    body,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
  });

  if (response.ok) {
    return response;
  }

  const status = response.status;

  if (status === 401) {
    expireSession();

    throw new ApiError(401, 'Oturumunuz sona erdi.');
  }

  if (status === 403) {
    throw new ApiError(403, 'Bu işlem için yetkiniz yok.');
  }

  if (status === 400) {
    throw new ApiError(400, 'Bilgileri kontrol edip sayfayı yenileyin.');
  }

  if (status === 404 || status === 412 || status === 428 || status === 409) {
    throw new ApiError(status, 'Kayıt güncel değil.');
  }

  throw new ApiError(500, 'İşlem başarısız.');
}

async function readCustomer(response: Response): Promise<Customer> {
  return parseCustomer(await readJson(response));
}

export const httpCustomers: CustomerService = {
  async getCustomers(_, query = {}) {
    const params = new URLSearchParams();

    for (const key of ['search', 'isArchived', 'page', 'pageSize', 'sortOrder'] as const) {
      const value = query[key];

      if (value !== undefined) {
        params.set(key, String(value));
      }
    }

    const response = await request(params.size ? '?' + params : '');

    return parsePage(await readJson(response), parseCustomer);
  },

  async getCustomerById(_, id) {
    const response = await request(path(id));

    const customer = await readCustomer(response);
    const etag = response.headers.get('ETag');

    if (!etag || !/^"[^"\r\n]+"$/.test(etag) || customer.id.toLowerCase() !== id.toLowerCase()) {
      return invalidResponse();
    }

    return {
      ...customer,
      etag,
    };
  },

  async createCustomer(_, input) {
    const response = await request('', 'POST', input);

    return readCustomer(response);
  },

  async updateCustomer(_, id, input, etag) {
    if (!etag) {
      throw new ApiError(428, 'Sayfayı yenileyin.');
    }

    if (!/^"[^"\r\n]+"$/.test(etag)) {
      throw new ApiError(400, 'Geçersiz kayıt sürümü.');
    }

    const response = await request(path(id), 'PUT', input, etag);

    const customer = await readCustomer(response);

    if (customer.id.toLowerCase() !== id.toLowerCase()) {
      return invalidResponse();
    }

    return customer;
  },

  async archiveCustomer(_, id) {
    await request(path(id) + '/archive', 'PATCH');
  },
};

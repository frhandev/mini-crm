import type { Customer } from '@/types/customer';
import { ApiError } from '../../lib/api-error.ts';
import { AuthApiError, csrfToken } from '../auth/auth-api.ts';
import type { CustomerService, CreateCustomerRequest } from './customer-contracts.ts';

function path(id: string) {
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))
    throw new ApiError(400, 'Geçersiz müşteri.');

  return '/' + id;
}

async function request(suffix: string, method = 'GET', data?: CreateCustomerRequest, tag?: string) {
  const headers = new Headers();

  if (method !== 'GET') {
    try {
      headers.set('X-CSRF-TOKEN', await csrfToken());
    } catch (error) {
      if (error instanceof AuthApiError && error.status === 401) {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('crm:expired'));
        }

        throw new ApiError(401, 'Oturumunuz sona erdi.');
      }

      throw error;
    }
  }

  if (tag) {
    headers.set('If-Match', tag);
  }

  let body;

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

  const r = await fetch('/api/customers' + suffix, {
    method,
    body,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
  });

  if (r.ok) return r;

  const s = r.status;

  if (s === 401 && typeof window !== 'undefined') {
    window.dispatchEvent(new Event('crm:expired'));
  }

  if (s === 401) {
    throw new ApiError(s, 'Oturumunuz sona erdi.');
  }

  if (s === 403) {
    throw new ApiError(s, 'Bu işlem için yetkiniz yok.');
  }

  if (s === 400) {
    throw new ApiError(s, 'Bilgileri kontrol edip sayfayı yenileyin.');
  }

  if (s === 404 || s === 412 || s === 428 || s === 409) {
    throw new ApiError(s, 'Kayıt güncel değil.');
  }

  throw new ApiError(500, 'İşlem başarısız.');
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

    return (await request(params.size ? '?' + params : '')).json();
  },

  async getCustomerById(_, id) {
    const r = await request(path(id));

    const customer: Customer = await r.json();

    return {
      ...customer,
      etag: r.headers.get('ETag') ?? undefined,
    };
  },

  async createCustomer(_, input) {
    return (await request('', 'POST', input)).json();
  },

  async updateCustomer(_, id, input, etag) {
    if (!etag) {
      throw new ApiError(428, 'Sayfayı yenileyin.');
    }

    return (await request(path(id), 'PUT', input, etag)).json();
  },

  async archiveCustomer(_, id) {
    await request(path(id) + '/archive', 'PATCH');
  },
};

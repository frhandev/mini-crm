import type { Customer } from '@/types/customer';
import type { Member } from '@/types/user';

import { ApiError } from '../../lib/api-error.ts';
import { customerSeed } from './customer-seed.ts';
import type { CreateCustomerRequest, CustomerService } from './customer-contracts.ts';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100; // Provisional mock limit (OD-08).
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function requireActor(actor: Member | null): Member {
  if (!actor || actor.active !== true) {
    throw new ApiError(401, 'Oturum açmanız gerekiyor.');
  }

  return actor;
}

function normalizeId(id: string): string {
  if (typeof id !== 'string' || !UUID_PATTERN.test(id)) {
    throw new ApiError(400, 'Geçersiz müşteri kimliği.');
  }

  return id.toLowerCase();
}

function normalizeSearch(value: string): string {
  return value.trim().toLocaleLowerCase('tr-TR');
}

function normalizeInput(input: CreateCustomerRequest): CreateCustomerRequest {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ApiError(400, 'Geçersiz müşteri bilgileri.');
  }

  // Temporary mock validation only. Final field rules remain open under OD-02.
  function requiredString(value: unknown, label: string): string {
    if (typeof value !== 'string' || !value.trim()) {
      throw new ApiError(400, `${label} zorunludur.`);
    }
    return value.trim();
  }

  const name = requiredString(input.name, 'Yetkili adı');
  const companyName = requiredString(input.companyName, 'Şirket adı');
  const email = requiredString(input.email, 'E-posta');
  const phone = requiredString(input.phone, 'Telefon');

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, 'Geçerli bir e-posta adresi girin.');
  }

  // Explicitly select editable fields; ignore caller-supplied metadata.
  return { name, companyName, email, phone };
}

export function createMockCustomerService(
  seed: readonly Readonly<Customer>[] = customerSeed,
): CustomerService {
  // Each service instance owns an independent copy of the seed data.
  const store = new Map<string, Customer>(seed.map((customer) => [customer.id, { ...customer }]));

  function findCustomer(id: string): Customer {
    const customer = store.get(normalizeId(id));

    if (!customer) {
      throw new ApiError(404, 'Müşteri bulunamadı.');
    }

    return customer;
  }

  return {
    async getCustomers(actor, query = {}) {
      requireActor(actor);

      if (!query || typeof query !== 'object' || Array.isArray(query)) {
        throw new ApiError(400, 'Geçersiz liste sorgusu.');
      }

      const {
        search = '',
        isArchived,
        page = 1,
        pageSize = DEFAULT_PAGE_SIZE,
        sortOrder = 'newest',
      } = query;

      if (
        !Number.isSafeInteger(page) ||
        page < 1 ||
        !Number.isSafeInteger(pageSize) ||
        pageSize < 1 ||
        pageSize > MAX_PAGE_SIZE
      ) {
        throw new ApiError(400, 'Geçersiz sayfalama parametreleri.');
      }

      if (
        typeof search !== 'string' ||
        (isArchived !== undefined && typeof isArchived !== 'boolean') ||
        (sortOrder !== 'newest' && sortOrder !== 'oldest')
      ) {
        throw new ApiError(400, 'Geçersiz arama veya filtre parametresi.');
      }

      const term = normalizeSearch(search);
      const matching = [...store.values()]
        .filter(
          (customer) =>
            (isArchived === undefined || customer.isArchived === isArchived) &&
            [customer.name, customer.companyName, customer.email].some((value) =>
              normalizeSearch(value).includes(term),
            ),
        )
        .sort((a, b) => {
          const dateDifference = Date.parse(a.createdAt) - Date.parse(b.createdAt);
          return (
            (sortOrder === 'newest' ? -dateDifference : dateDifference) || a.id.localeCompare(b.id)
          );
        });

      const totalCount = matching.length;
      const totalPages = Math.ceil(totalCount / pageSize);
      const items =
        page > totalPages
          ? []
          : matching
              .slice((page - 1) * pageSize, page * pageSize)
              .map((customer) => ({ ...customer }));

      return { items, page, pageSize, totalCount, totalPages };
    },

    async getCustomerById(actor, id) {
      requireActor(actor);
      return { ...findCustomer(id) };
    },

    async createCustomer(actor, input) {
      requireActor(actor);
      const fields = normalizeInput(input);
      const customer: Customer = {
        ...fields,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        isArchived: false,
      };

      store.set(customer.id, customer);
      return { ...customer };
    },

    async updateCustomer(actor, id, input) {
      requireActor(actor);
      const existing = findCustomer(id);
      const fields = normalizeInput(input);

      // Archived record editing is allowed provisionally (OD-04).
      const updated: Customer = { ...existing, ...fields };
      store.set(existing.id, updated);
      return { ...updated };
    },

    async archiveCustomer(actor, id) {
      const member = requireActor(actor);

      if (!member.admin) {
        throw new ApiError(403, 'Bu işlem için yönetici yetkisi gerekir.');
      }

      const existing = findCustomer(id);
      if (!existing.isArchived) {
        store.set(existing.id, { ...existing, isArchived: true });
      }
      // Repeated archive calls are provisionally idempotent (OD-09).
    },
  };
}

// Shared instance for future UI integration. Tests must use isolated instances.
export const customerService = createMockCustomerService();

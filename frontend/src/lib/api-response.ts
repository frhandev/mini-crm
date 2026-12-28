import { ApiError } from './api-error.ts';

import type { Customer } from '../types/customer.ts';
import type { Member } from '../types/user.ts';
import type { Item, Status } from '../types/quotation.ts';
import type { PaginatedResponse } from '../types/pagination.ts';
import type { QuotationResponse } from '../features/quotations/quotation-contracts.ts';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EMPTY_UUID = '00000000-0000-0000-0000-000000000000';

export function invalidResponse(): never {
  throw new ApiError(500, 'Geçersiz sunucu yanıtı.');
}

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value) && value !== EMPTY_UUID;
}

export function requireRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return invalidResponse();
  }

  return value as Record<string, unknown>;
}

export function requireText(value: unknown, maxLength: number): string {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.length > maxLength ||
    value.includes('\0')
  ) {
    return invalidResponse();
  }

  return value;
}

function requireUuid(value: unknown): string {
  if (!isUuid(value)) {
    return invalidResponse();
  }

  return value;
}

function requireBoolean(value: unknown): boolean {
  if (typeof value !== 'boolean') {
    return invalidResponse();
  }

  return value;
}

function requireDate(value: unknown): string {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) {
    return invalidResponse();
  }

  return value;
}

function requireInteger(value: unknown, minimum: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum) {
    return invalidResponse();
  }

  return value;
}

function requireAmount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return invalidResponse();
  }

  return value;
}

function requireStatus(value: unknown): Status {
  switch (value) {
    case 'Draft':
    case 'Sent':
    case 'Accepted':
    case 'Rejected':
      return value;

    default:
      return invalidResponse();
  }
}

export async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return invalidResponse();
  }
}

export function parsePage<T>(
  value: unknown,
  parseItem: (value: unknown) => T,
): PaginatedResponse<T> {
  const data = requireRecord(value);

  const page = requireInteger(data.page, 1);
  const pageSize = requireInteger(data.pageSize, 1);
  const totalCount = requireInteger(data.totalCount, 0);
  const totalPages = requireInteger(data.totalPages, 0);

  if (
    !Array.isArray(data.items) ||
    pageSize > 100 ||
    data.items.length > pageSize ||
    data.items.length > totalCount ||
    totalPages !== Math.ceil(totalCount / pageSize)
  ) {
    return invalidResponse();
  }

  return {
    items: data.items.map(parseItem),
    page,
    pageSize,
    totalCount,
    totalPages,
  };
}

export function parseCustomer(value: unknown): Customer {
  const data = requireRecord(value);

  return {
    id: requireUuid(data.id),
    name: requireText(data.name, 100),
    companyName: requireText(data.companyName, 150),
    email: requireText(data.email, 254),
    phone: requireText(data.phone, 30),
    createdAt: requireDate(data.createdAt),
    isArchived: requireBoolean(data.isArchived),
  };
}

export function parseMember(value: unknown): Member {
  const data = requireRecord(value);

  return {
    id: requireUuid(data.id),
    name: requireText(data.name, 100),
    email: requireText(data.email, 254),
    admin: requireBoolean(data.admin),
    active: requireBoolean(data.active),
  };
}

function requireQuantity(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return invalidResponse();
  }

  return value;
}

function parseQuotationItem(value: unknown): Item {
  const data = requireRecord(value);

  return {
    description: requireText(data.description, 1000),
    quantity: requireQuantity(data.quantity),
    unitPrice: requireAmount(data.unitPrice),
  };
}

export function parseQuotation(value: unknown): QuotationResponse {
  const data = requireRecord(value);

  if (!Array.isArray(data.items)) {
    return invalidResponse();
  }

  return {
    id: requireUuid(data.id),
    reference: requireText(data.reference, 100),
    customerId: requireUuid(data.customerId),
    createdAt: requireDate(data.createdAt),
    status: requireStatus(data.status),
    items: data.items.map(parseQuotationItem),
    totalAmount: requireAmount(data.totalAmount),
  };
}

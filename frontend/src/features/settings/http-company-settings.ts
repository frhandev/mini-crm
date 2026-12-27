import type { Member } from '@/types/user';
import { ApiError } from '../../lib/api-error.ts';
import { accountMessages, requiredText, normalizeAccountEmail } from '../../lib/account-policy.ts';
import { AuthApiError, csrfToken } from '../auth/auth-api.ts';
import type { CompanySettings, CompanySettingsInput } from './mock-company-settings-service.ts';

const BASE_PATH = '/api/settings/company';

function expireSession(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('crm:expired'));
  }
}

function normalizeInput(input: CompanySettingsInput): CompanySettingsInput {
  const companyName = requiredText(input.companyName, 150, accountMessages.company);

  const contactEmail = normalizeAccountEmail(input.contactEmail);

  if (companyName.includes('\0') || contactEmail.includes('\0')) {
    throw new ApiError(400, accountMessages.invalidInput);
  }

  return {
    companyName,
    contactEmail,
  };
}

async function parseSettings(response: Response): Promise<CompanySettings> {
  let value: unknown;

  try {
    value = await response.json();
  } catch {
    throw new ApiError(500, 'Geçersiz sunucu yanıtı.');
  }

  if (!value || typeof value !== 'object') {
    throw new ApiError(500, 'Geçersiz sunucu yanıtı.');
  }

  const item = value as Record<string, unknown>;

  if (
    typeof item.companyName !== 'string' ||
    typeof item.contactEmail !== 'string' ||
    item.language !== 'tr-TR' ||
    item.currency !== 'TRY'
  ) {
    throw new ApiError(500, 'Geçersiz sunucu yanıtı.');
  }

  return {
    companyName: item.companyName,
    contactEmail: item.contactEmail,
    language: 'tr-TR',
    currency: 'TRY',
  };
}

async function request(
  method: 'GET' | 'PUT',
  input?: CompanySettingsInput,
): Promise<CompanySettings> {
  const headers = new Headers();

  let body: string | undefined;

  if (method === 'PUT') {
    try {
      const token = await csrfToken();

      if (typeof token !== 'string' || !token.trim()) {
        throw new ApiError(500, 'CSRF doğrulanamadı.');
      }

      headers.set('X-CSRF-TOKEN', token);
    } catch (error) {
      if (error instanceof AuthApiError && error.status === 401) {
        expireSession();

        throw new ApiError(401, 'Oturumunuz sona erdi.');
      }

      throw error;
    }

    headers.set('Content-Type', 'application/json');

    body = JSON.stringify(input);
  }

  const response = await fetch(BASE_PATH, {
    method,
    headers,
    body,
    credentials: 'same-origin',
    cache: 'no-store',
  });

  if (response.ok) {
    return parseSettings(response);
  }

  switch (response.status) {
    case 400:
      throw new ApiError(400, accountMessages.invalidInput);

    case 401:
      expireSession();

      throw new ApiError(401, 'Oturumunuz sona erdi.');

    case 403:
      throw new ApiError(403, 'Yönetici yetkisi gerekir.');

    default:
      throw new ApiError(500, 'İşlem tamamlanamadı.');
  }
}

export const httpCompanySettings = {
  async getSettings(): Promise<CompanySettings> {
    return request('GET');
  },

  async updateSettings(
    _actor: Member | null,
    input: CompanySettingsInput,
  ): Promise<CompanySettings> {
    return request('PUT', normalizeInput(input));
  },
};

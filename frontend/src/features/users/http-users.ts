import type { Member } from '@/types/user';
import { ApiError } from '../../lib/api-error.ts';
import { accountMessages, requiredText, normalizeAccountEmail } from '../../lib/account-policy.ts';
import { AuthApiError, csrfToken } from '../auth/auth-api.ts';
import type { MemberInput } from './user-contracts.ts';
import type { UserManagementService } from './user-management-contracts.ts';

const BASE_PATH = '/api/users';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function memberPath(id: string): string {
  if (
    typeof id !== 'string' ||
    !UUID_PATTERN.test(id) ||
    id === '00000000-0000-0000-0000-000000000000'
  ) {
    throw new ApiError(400, accountMessages.invalidId);
  }

  return '/' + id;
}

function expireSession(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('crm:expired'));
  }
}

function normalizeInput(input: MemberInput): MemberInput {
  const name = requiredText(input.name, 100, accountMessages.name);

  const email = normalizeAccountEmail(input.email);

  if (name.includes('\0') || email.includes('\0')) {
    throw new ApiError(400, accountMessages.invalidInput);
  }

  if (typeof input.admin !== 'boolean') {
    throw new ApiError(400, accountMessages.role);
  }

  return {
    name,
    email,
    admin: input.admin,
  };
}

function requirePassword(password: unknown): string {
  if (
    typeof password !== 'string' ||
    password.length < 12 ||
    password.length > 256 ||
    !password.trim()
  ) {
    throw new ApiError(400, accountMessages.invalidInput);
  }

  return password;
}

function parseMember(value: unknown): Member {
  if (!value || typeof value !== 'object') {
    throw new ApiError(500, 'Geçersiz sunucu yanıtı.');
  }

  const item = value as Record<string, unknown>;

  if (
    typeof item.id !== 'string' ||
    !UUID_PATTERN.test(item.id) ||
    typeof item.name !== 'string' ||
    typeof item.email !== 'string' ||
    typeof item.admin !== 'boolean' ||
    typeof item.active !== 'boolean'
  ) {
    throw new ApiError(500, 'Geçersiz sunucu yanıtı.');
  }

  return {
    id: item.id,
    name: item.name,
    email: item.email,
    admin: item.admin,
    active: item.active,
  };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new ApiError(500, 'Geçersiz sunucu yanıtı.');
  }
}

async function conflictMessage(response: Response): Promise<string> {
  try {
    const problem = await response.json();

    switch (problem?.title) {
      case 'The email address is already in use.':
        return accountMessages.duplicateEmail;

      case 'You cannot remove your own administrator role.':
        return accountMessages.selfRole;

      case 'You cannot deactivate your own account.':
        return accountMessages.selfDisable;

      case 'At least one active administrator is required.':
        return accountMessages.lastAdmin;

      default:
        return 'Hesap durumu değişmiş olabilir.';
    }
  } catch {
    return 'Hesap durumu değişmiş olabilir.';
  }
}

async function request(suffix: string, method = 'GET', data?: object): Promise<Response> {
  const headers = new Headers();

  if (method !== 'GET') {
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
  }

  let body: string | undefined;

  if (data !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(data);
  }

  const response = await fetch(BASE_PATH + suffix, {
    method,
    headers,
    body,
    credentials: 'same-origin',
    cache: 'no-store',
  });

  if (response.ok) {
    return response;
  }

  switch (response.status) {
    case 400:
      throw new ApiError(400, 'Bilgileri kontrol edin.');

    case 401:
      expireSession();

      throw new ApiError(401, 'Oturumunuz sona erdi.');

    case 403:
      throw new ApiError(403, 'Yönetici yetkisi gerekir.');

    case 404:
      throw new ApiError(404, 'Kullanıcı bulunamadı.');

    case 409:
      throw new ApiError(409, await conflictMessage(response));

    default:
      throw new ApiError(500, 'İşlem tamamlanamadı.');
  }
}

export const httpUsers: UserManagementService = {
  async getMembers() {
    const response = await request('');
    const data = await readJson(response);

    if (!Array.isArray(data)) {
      throw new ApiError(500, 'Geçersiz sunucu yanıtı.');
    }

    return data.map(parseMember);
  },

  async createMember(_, input) {
    const fields = normalizeInput(input);
    const password = requirePassword(input.password);

    const response = await request('', 'POST', {
      ...fields,
      password,
    });

    return parseMember(await readJson(response));
  },

  async updateMember(_, id, input) {
    const response = await request(memberPath(id), 'PUT', normalizeInput(input));

    return parseMember(await readJson(response));
  },

  async deactivateMember(_, id) {
    const response = await request(memberPath(id) + '/deactivate', 'PATCH');

    return parseMember(await readJson(response));
  },
};

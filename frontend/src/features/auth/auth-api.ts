import type { Member } from '@/types/user';

import type { LoginCredentials } from './auth.types';

export class AuthApiError extends Error {
  public readonly status: number;

  constructor(status: number) {
    super(`Authentication request failed (${status}).`);

    this.name = 'AuthApiError';
    this.status = status;
  }
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const emptyUuid = '00000000-0000-0000-0000-000000000000';

function requireObject(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new AuthApiError(500);
  }

  return value as Record<string, unknown>;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new AuthApiError(500);
  }
}

async function readMember(response: Response): Promise<Member> {
  const data = requireObject(await readJson(response));

  if (
    typeof data.id !== 'string' ||
    !uuidPattern.test(data.id) ||
    data.id === emptyUuid ||
    typeof data.name !== 'string' ||
    !data.name.trim() ||
    data.name.length > 100 ||
    typeof data.email !== 'string' ||
    !data.email.trim() ||
    data.email.length > 254 ||
    typeof data.admin !== 'boolean' ||
    data.active !== true
  ) {
    throw new AuthApiError(500);
  }

  return {
    id: data.id,
    name: data.name,
    email: data.email,
    admin: data.admin,
    active: true,
  };
}

export async function csrfToken(): Promise<string> {
  const response = await fetch('/api/auth/csrf', {
    credentials: 'same-origin',
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new AuthApiError(response.status);
  }

  const data = requireObject(await readJson(response));

  if (typeof data.token !== 'string' || !data.token.trim()) {
    throw new AuthApiError(500);
  }

  return data.token;
}

async function post(path: string, body?: unknown): Promise<Response> {
  const token = await csrfToken();

  return fetch(path, {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-TOKEN': token,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export const authApi = {
  async login(credentials: LoginCredentials): Promise<Member> {
    const response = await post('/api/auth/login', {
      email: credentials.email,
      password: credentials.password,
    });

    if (!response.ok) {
      throw new AuthApiError(response.status);
    }

    return readMember(response);
  },

  async me(): Promise<Member | null> {
    const response = await fetch('/api/auth/me', {
      credentials: 'same-origin',
      cache: 'no-store',
    });

    if (response.status === 401) {
      return null;
    }

    if (!response.ok) {
      throw new AuthApiError(response.status);
    }

    return readMember(response);
  },

  async logout(): Promise<void> {
    let response: Response;

    try {
      response = await post('/api/auth/logout');
    } catch (error) {
      if (error instanceof AuthApiError && error.status === 401) {
        return;
      }

      throw error;
    }

    if (!response.ok && response.status !== 401) {
      throw new AuthApiError(response.status);
    }
  },
};

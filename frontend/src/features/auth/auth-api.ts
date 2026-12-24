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

export async function csrfToken(): Promise<string> {
  const response = await fetch('/api/auth/csrf', {
    credentials: 'same-origin',
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new AuthApiError(response.status);
  }

  const data = (await response.json()) as {
    token: string;
  };

  return data.token;
}

async function post(path: string, body?: unknown): Promise<Response> {
  const token = await csrfToken();

  return fetch(path, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-TOKEN': token,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export const authApi = {
  async login(credentials: LoginCredentials): Promise<Member> {
    const response = await post('/api/auth/login', credentials);

    if (!response.ok) {
      throw new AuthApiError(response.status);
    }

    return response.json() as Promise<Member>;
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

    return response.json() as Promise<Member>;
  },

  async logout(): Promise<void> {
    const response = await post('/api/auth/logout');

    if (!response.ok && response.status !== 401) {
      throw new AuthApiError(response.status);
    }
  },
};

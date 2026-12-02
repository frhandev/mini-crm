import type { Member } from '@/types/user';

import type { LoginCredentials, LoginResult } from './auth.types';

import { mockMembers, MOCK_PASSWORD } from './mock-accounts';

const SESSION_KEY = 'mini-crm:mock-session:v1';

const LOGIN_ERROR = 'E-posta veya parola hatalı.';

export function authenticate(credentials: LoginCredentials): LoginResult {
  const normalizedEmail = credentials.email.trim().toLowerCase();

  const member = mockMembers.find((record) => record.email.toLowerCase() === normalizedEmail);

  if (!member || !member.active || credentials.password !== MOCK_PASSWORD) {
    return {
      ok: false,
      message: LOGIN_ERROR,
    };
  }

  return {
    ok: true,
    user: member,
  };
}

export function saveMockSession(userId: string): void {
  try {
    sessionStorage.setItem(SESSION_KEY, userId);
  } catch {
    // Authentication can still work in memory
    // when browser storage is unavailable.
  }
}

export function restoreMockSession(): Member | null {
  try {
    const userId = sessionStorage.getItem(SESSION_KEY);

    if (!userId) {
      return null;
    }

    const member = mockMembers.find((record) => record.id === userId && record.active);

    return member ?? null;
  } catch {
    return null;
  }
}

export function clearMockSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // In-memory authentication state is cleared
    // independently by AuthProvider.
  }
}

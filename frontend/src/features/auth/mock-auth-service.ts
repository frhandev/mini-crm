import type { Member } from '@/types/user';
import type { LoginCredentials, LoginResult } from './auth.types';
import { MOCK_PASSWORD } from './mock-accounts.ts';
import { userService } from '../users/mock-user-service.ts';
import type { UserService } from '../users/user-contracts.ts';

const SESSION_KEY = 'mini-crm:mock-session:v1';
const LOGIN_ERROR = 'E-posta veya parola hatalı.';

type SessionStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function authenticate(
  credentials: LoginCredentials,
  users: Pick<UserService, 'findActiveMemberByEmail'> = userService,
): LoginResult {
  const member =
    typeof credentials?.email === 'string'
      ? users.findActiveMemberByEmail(credentials.email)
      : null;
  if (!member || credentials.password !== MOCK_PASSWORD) {
    return { ok: false, message: LOGIN_ERROR };
  }
  return { ok: true, user: member };
}

export function saveMockSession(userId: string, storage?: SessionStorage): void {
  try {
    (storage ?? sessionStorage).setItem(SESSION_KEY, userId);
  } catch {
    // Authentication may still work in memory when storage is unavailable.
  }
}

export function restoreMockSession(
  users: Pick<UserService, 'getActiveMemberSnapshot'> = userService,
  storage?: SessionStorage,
): Member | null {
  try {
    const target = storage ?? sessionStorage;
    const userId = target.getItem(SESSION_KEY);
    if (!userId) return null;
    const member = users.getActiveMemberSnapshot(userId);
    if (!member) {
      target.removeItem(SESSION_KEY);
      return null;
    }
    return { ...member };
  } catch {
    return null;
  }
}

export function clearMockSession(storage?: SessionStorage): void {
  try {
    (storage ?? sessionStorage).removeItem(SESSION_KEY);
  } catch {
    // In-memory session is cleared independently by AuthProvider.
  }
}

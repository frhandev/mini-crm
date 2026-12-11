import { useState, useSyncExternalStore, type ReactNode } from 'react';
import type { AuthContextValue, LoginCredentials, LoginResult } from './auth.types';
import { AuthContext } from './auth-context';
import {
  authenticate,
  saveMockSession,
  restoreMockSession,
  clearMockSession,
} from './mock-auth-service';
import { userService } from '../users/mock-user-service';

type AuthProviderProps = { children: ReactNode };

export function AuthProvider({ children }: AuthProviderProps) {
  const [userId, setUserId] = useState<string | null>(() => restoreMockSession()?.id ?? null);
  const user = useSyncExternalStore(userService.subscribe, () =>
    userService.getActiveMemberSnapshot(userId),
  );

  function login(credentials: LoginCredentials): LoginResult {
    const result = authenticate(credentials);
    if (result.ok === false) return result;
    saveMockSession(result.user.id);
    setUserId(result.user.id);
    return result;
  }

  function logout(): void {
    clearMockSession();
    setUserId(null);
  }

  const value: AuthContextValue = {
    user,
    isAuthenticated: user !== null,
    isAdmin: user?.admin === true,
    login,
    logout,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

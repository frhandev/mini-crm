import { useState, type ReactNode } from 'react';

import type { Member } from '@/types/user';

import type { AuthContextValue, LoginCredentials, LoginResult } from './auth.types';

import { AuthContext } from './auth-context';

import {
  authenticate,
  saveMockSession,
  restoreMockSession,
  clearMockSession,
} from './mock-auth-service';

type AuthProviderProps = {
  children: ReactNode;
};

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<Member | null>(restoreMockSession);

  function login(credentials: LoginCredentials): LoginResult {
    const result = authenticate(credentials);

    if (result.ok === false) {
      return result;
    }

    saveMockSession(result.user.id);
    setUser(result.user);

    return result;
  }

  function logout(): void {
    clearMockSession();
    setUser(null);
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

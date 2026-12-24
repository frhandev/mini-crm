import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';

import type { Member } from '@/types/user';

import type { AuthContextValue, LoginCredentials, LoginResult } from './auth.types';

import { AuthContext } from './auth-context';
import { authApi, AuthApiError } from './auth-api';
import { isMockMode } from './auth-mode';

import {
  authenticate,
  saveMockSession,
  restoreMockSession,
  clearMockSession,
} from './mock-auth-service';

import { userService } from '../users/mock-user-service';

type AuthProviderProps = {
  children: ReactNode;
};

function MockAuthProvider({ children }: AuthProviderProps) {
  const [userId, setUserId] = useState<string | null>(() => restoreMockSession()?.id ?? null);

  const user = useSyncExternalStore(userService.subscribe, () =>
    userService.getActiveMemberSnapshot(userId),
  );

  function login(credentials: LoginCredentials): Promise<LoginResult> {
    const result = authenticate(credentials);

    if (result.ok === false) {
      return Promise.resolve(result);
    }

    saveMockSession(result.user.id);
    setUserId(result.user.id);

    return Promise.resolve(result);
  }

  function logout(): Promise<void> {
    clearMockSession();
    setUserId(null);

    return Promise.resolve();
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

function RealAuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<Member | null>(null);

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const expire = () => setUser(null);

    window.addEventListener('crm:expired', expire);

    let active = true;

    authApi
      .me()
      .then((member) => {
        if (!active) return;

        setUser(member);
        setStatus('ready');
      })
      .catch(() => {
        if (!active) return;

        setStatus('error');
      });

    return () => {
      active = false;

      window.removeEventListener('crm:expired', expire);
    };
  }, []);

  async function login(credentials: LoginCredentials): Promise<LoginResult> {
    try {
      const member = await authApi.login(credentials);

      setUser(member);

      return {
        ok: true,
        user: member,
      };
    } catch (error) {
      let message = 'Sunucuya bağlanılamadı. Tekrar deneyin.';

      if (error instanceof AuthApiError) {
        if (error.status === 400 || error.status === 401) {
          message = 'E-posta veya parola hatalı.';
        } else if (error.status === 429) {
          message = 'Çok fazla giriş denemesi. Daha sonra tekrar deneyin.';
        }
      }

      return {
        ok: false,
        message,
      };
    }
  }

  async function logout(): Promise<void> {
    await authApi.logout();

    setUser(null);
  }

  if (status === 'loading') {
    return (
      <main className="login">
        <p role="status">Oturum kontrol ediliyor…</p>
      </main>
    );
  }

  if (status === 'error') {
    return (
      <main className="login">
        <div>
          <p role="alert">Oturum doğrulanamadı.</p>

          <button type="button" onClick={() => window.location.reload()}>
            Tekrar deneyin
          </button>
        </div>
      </main>
    );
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

export function AuthProvider({ children }: AuthProviderProps) {
  return isMockMode ? (
    <MockAuthProvider>{children}</MockAuthProvider>
  ) : (
    <RealAuthProvider>{children}</RealAuthProvider>
  );
}

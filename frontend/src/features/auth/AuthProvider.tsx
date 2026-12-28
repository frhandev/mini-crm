import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';

import type { Member } from '@/types/user';

import type { AuthContextValue, LoginCredentials, LoginResult } from './auth.types';

import { AuthContext } from './auth-context';
import { authApi, AuthApiError } from './auth-api';
import { createAuthLifecycle } from './auth-lifecycle';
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

  function refreshUser(): Promise<void> {
    return Promise.resolve();
  }

  const value: AuthContextValue = {
    user,
    isAuthenticated: user !== null,
    isAdmin: user?.admin === true,
    login,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function RealAuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<Member | null>(null);

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const [lifecycle] = useState(createAuthLifecycle);

  useEffect(() => {
    let active = true;

    function expire() {
      lifecycle.invalidate();
      setUser(null);
    }

    window.addEventListener('crm:expired', expire);

    const ticket = lifecycle.beginRead();

    if (ticket !== null) {
      authApi
        .me()
        .then((member) => {
          if (!active) return;

          if (lifecycle.isCurrent(ticket)) {
            setUser(member);
          }

          setStatus('ready');
        })
        .catch(() => {
          if (!active) return;

          setStatus(lifecycle.isCurrent(ticket) ? 'error' : 'ready');
        });
    }

    return () => {
      active = false;

      lifecycle.invalidate();

      window.removeEventListener('crm:expired', expire);
    };
  }, [lifecycle]);

  async function refreshUser(): Promise<void> {
    const ticket = lifecycle.beginRead();

    if (ticket === null) {
      return;
    }

    try {
      const member = await authApi.me();

      if (lifecycle.isCurrent(ticket)) {
        setUser(member);
      }
    } catch (error) {
      if (!lifecycle.isCurrent(ticket)) {
        return;
      }

      throw error;
    }
  }

  async function login(credentials: LoginCredentials): Promise<LoginResult> {
    const ticket = lifecycle.beginMutation('login');

    if (ticket === null) {
      return {
        ok: false,
        message: 'Başka bir oturum işlemi devam ediyor.',
      };
    }

    try {
      const member = await authApi.login(credentials);

      if (!lifecycle.isCurrent(ticket)) {
        return {
          ok: false,
          message: 'Oturum durumu değişti.',
        };
      }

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
    } finally {
      lifecycle.finishMutation();
    }
  }

  async function logout(): Promise<void> {
    const ticket = lifecycle.beginMutation('logout');

    if (ticket === null) {
      throw new Error('Başka bir oturum işlemi devam ediyor.');
    }

    try {
      await authApi.logout();

      lifecycle.invalidate();

      setUser(null);
    } finally {
      lifecycle.finishMutation();
    }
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
    refreshUser,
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

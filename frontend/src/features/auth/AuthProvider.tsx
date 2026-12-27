import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';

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

  function refreshUser(): Promise<void> {
    // Mock account changes are already propagated
    // through useSyncExternalStore.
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

  const revision = useRef(0);

  useEffect(() => {
    const expire = () => {
      revision.current += 1;
      setUser(null);
    };

    window.addEventListener('crm:expired', expire);

    let active = true;

    const currentRevision = ++revision.current;

    authApi
      .me()
      .then((member) => {
        if (!active) return;

        if (currentRevision === revision.current) {
          setUser(member);
        }

        setStatus('ready');
      })
      .catch(() => {
        if (!active) return;

        setStatus(currentRevision === revision.current ? 'error' : 'ready');
      });

    return () => {
      active = false;
      revision.current += 1;

      window.removeEventListener('crm:expired', expire);
    };
  }, []);

  async function refreshUser(): Promise<void> {
    const currentRevision = ++revision.current;

    try {
      const member = await authApi.me();

      if (currentRevision !== revision.current) {
        return;
      }

      setUser(member);
    } catch (error) {
      if (currentRevision !== revision.current) {
        return;
      }

      throw error;
    }
  }

  async function login(credentials: LoginCredentials): Promise<LoginResult> {
    const currentRevision = ++revision.current;

    try {
      const member = await authApi.login(credentials);

      if (currentRevision !== revision.current) {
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
    }
  }

  async function logout(): Promise<void> {
    const currentRevision = ++revision.current;

    await authApi.logout();

    if (currentRevision === revision.current) {
      revision.current += 1;
      setUser(null);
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

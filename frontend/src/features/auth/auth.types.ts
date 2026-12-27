import type { Member } from '@/types/user';

export type LoginCredentials = {
  email: string;
  password: string;
};

export type LoginResult =
  | {
      ok: true;
      user: Member;
    }
  | {
      ok: false;
      message: string;
    };

export type AuthContextValue = {
  user: Member | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (credentials: LoginCredentials) => Promise<LoginResult>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

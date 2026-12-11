import type { Member } from '@/types/user';
import { ApiError } from '../../lib/api-error.ts';
import {
  accountMessages,
  normalizeAccountEmail,
  requiredText,
  requireObject,
} from '../../lib/account-policy.ts';
import { mockMembers } from '../auth/mock-accounts.ts';
import type { MemberInput, UserService } from './user-contracts.ts';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeInput(input: MemberInput): MemberInput {
  requireObject(input);
  const name = requiredText(input.name, 100, accountMessages.name);
  const email = normalizeAccountEmail(input.email);
  if (typeof input.admin !== 'boolean') throw new ApiError(400, accountMessages.role);
  return { name, email, admin: input.admin };
}

export function createMockUserService(
  seed: readonly Readonly<Member>[] = mockMembers,
): UserService {
  const store = new Map<string, Readonly<Member>>(
    seed.map((member) => [member.id, Object.freeze({ ...member })]),
  );
  const listeners = new Set<() => void>();

  function requireAdmin(actor: Member | null): Member {
    const current = actor && store.get(actor.id);
    if (!current || !current.active || actor?.active !== true) {
      throw new ApiError(401, 'Oturum açmanız gerekiyor.');
    }
    if (!current.admin) throw new ApiError(403, 'Yönetici yetkisi gerekir.');
    return { ...current };
  }

  function findMember(id: string): Readonly<Member> {
    if (typeof id !== 'string' || !UUID_PATTERN.test(id)) {
      throw new ApiError(400, accountMessages.invalidId);
    }
    const member = store.get(id.toLowerCase());
    if (!member) throw new ApiError(404, 'Kullanıcı bulunamadı.');
    return member;
  }

  function requireUniqueEmail(email: string, exceptId?: string) {
    if (
      [...store.values()].some(
        (member) => member.id !== exceptId && member.email.toLowerCase() === email,
      )
    ) {
      throw new ApiError(409, accountMessages.duplicateEmail);
    }
  }

  function requireRemainingAdmin(next: Member) {
    if (next.active && next.admin) return;
    if (
      ![...store.values()].some((member) => member.id !== next.id && member.active && member.admin)
    ) {
      throw new ApiError(409, accountMessages.lastAdmin);
    }
  }

  function write(member: Member): Member {
    store.set(member.id, Object.freeze({ ...member }));
    for (const listener of listeners) listener();
    return { ...member };
  }

  return {
    requireAdmin,
    getMembers(actor) {
      requireAdmin(actor);
      return [...store.values()].map((member) => ({ ...member }));
    },
    createMember(actor, input) {
      requireAdmin(actor);
      const fields = normalizeInput(input);
      requireUniqueEmail(fields.email);
      return write({ ...fields, id: crypto.randomUUID(), active: true });
    },
    updateMember(actor, id, input) {
      const current = requireAdmin(actor);
      const existing = findMember(id);
      const fields = normalizeInput(input);
      if (existing.id === current.id && !fields.admin) {
        throw new ApiError(409, accountMessages.selfRole);
      }
      requireUniqueEmail(fields.email, existing.id);
      const updated = { ...existing, ...fields };
      requireRemainingAdmin(updated);
      return write(updated);
    },
    deactivateMember(actor, id) {
      const current = requireAdmin(actor);
      const existing = findMember(id);
      if (existing.id === current.id) throw new ApiError(409, accountMessages.selfDisable);
      if (!existing.active) return { ...existing };
      const updated = { ...existing, active: false };
      requireRemainingAdmin(updated);
      return write(updated);
    },
    findActiveMemberByEmail(email) {
      const member = [...store.values()].find(
        (record) => record.active && record.email.toLowerCase() === email.trim().toLowerCase(),
      );
      return member ? { ...member } : null;
    },
    getActiveMemberSnapshot(id) {
      const member = id ? store.get(id) : undefined;
      // Stable, frozen snapshot for useSyncExternalStore. Never mutate it.
      return member?.active ? member : null;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

// One store for authentication, user management and administrative checks.
export const userService = createMockUserService();

import type { Member } from '@/types/user';

export type MemberInput = Pick<Member, 'name' | 'email' | 'admin'>;

export interface UserService {
  getMembers(actor: Member | null): Member[];
  createMember(actor: Member | null, input: MemberInput): Member;
  updateMember(actor: Member | null, id: string, input: MemberInput): Member;
  deactivateMember(actor: Member | null, id: string): Member;
  requireAdmin(actor: Member | null): Member;
  findActiveMemberByEmail(email: string): Member | null;
  getActiveMemberSnapshot(id: string | null): Readonly<Member> | null;
  subscribe(listener: () => void): () => void;
}

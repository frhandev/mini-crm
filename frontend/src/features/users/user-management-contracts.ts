import type { Member } from '@/types/user';
import type { MemberInput } from './user-contracts.ts';

export type CreateMemberInput = MemberInput & {
  password?: string;
};

export interface UserManagementService {
  getMembers(actor: Member | null): Promise<Member[]>;

  createMember(actor: Member | null, input: CreateMemberInput): Promise<Member>;

  updateMember(actor: Member | null, id: string, input: MemberInput): Promise<Member>;

  deactivateMember(actor: Member | null, id: string): Promise<Member>;
}

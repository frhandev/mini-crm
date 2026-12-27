import { isMockMode } from '../auth/auth-mode.ts';
import { userService as mockUsers } from './mock-user-service.ts';
import { httpUsers } from './http-users.ts';
import type { UserManagementService } from './user-management-contracts.ts';

const mockUserManagement: UserManagementService = {
  async getMembers(actor) {
    return mockUsers.getMembers(actor);
  },

  async createMember(actor, input) {
    return mockUsers.createMember(actor, {
      name: input.name,
      email: input.email,
      admin: input.admin,
    });
  },

  async updateMember(actor, id, input) {
    return mockUsers.updateMember(actor, id, input);
  },

  async deactivateMember(actor, id) {
    return mockUsers.deactivateMember(actor, id);
  },
};

export const userManagementService: UserManagementService = isMockMode
  ? mockUserManagement
  : httpUsers;

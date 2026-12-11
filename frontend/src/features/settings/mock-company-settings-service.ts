import type { Member } from '@/types/user';
import {
  accountMessages,
  normalizeAccountEmail,
  requiredText,
  requireObject,
} from '../../lib/account-policy.ts';
import { userService } from '../users/mock-user-service.ts';
import type { UserService } from '../users/user-contracts.ts';

export type CompanySettings = {
  companyName: string;
  contactEmail: string;
  language: 'tr-TR';
  currency: 'TRY';
};
export type CompanySettingsInput = Pick<CompanySettings, 'companyName' | 'contactEmail'>;

const defaults: CompanySettings = {
  companyName: 'Yakamoz Çözümleri',
  contactEmail: 'bilgi@example.com',
  language: 'tr-TR',
  currency: 'TRY',
};

export function createMockCompanySettingsService(users: Pick<UserService, 'requireAdmin'>) {
  let settings = { ...defaults };
  return {
    getSettings(actor: Member | null): CompanySettings {
      users.requireAdmin(actor);
      return { ...settings };
    },
    updateSettings(actor: Member | null, input: CompanySettingsInput): CompanySettings {
      users.requireAdmin(actor);
      requireObject(input);
      const companyName = requiredText(input.companyName, 150, accountMessages.company);
      const contactEmail = normalizeAccountEmail(input.contactEmail);
      settings = { ...settings, companyName, contactEmail };
      return { ...settings };
    },
  };
}

export const companySettingsService = createMockCompanySettingsService(userService);

import type { Member } from '@/types/user';
import { isMockMode } from '../auth/auth-mode.ts';
import { httpCompanySettings } from './http-company-settings.ts';
import {
  companySettingsService as mockSettings,
  type CompanySettings,
  type CompanySettingsInput,
} from './mock-company-settings-service.ts';

interface CompanySettingsService {
  getSettings(actor: Member | null): Promise<CompanySettings>;

  updateSettings(actor: Member | null, input: CompanySettingsInput): Promise<CompanySettings>;
}

const mockCompanySettings: CompanySettingsService = {
  async getSettings(actor) {
    return mockSettings.getSettings(actor);
  },

  async updateSettings(actor, input) {
    return mockSettings.updateSettings(actor, input);
  },
};

export const companySettingsService: CompanySettingsService = isMockMode
  ? mockCompanySettings
  : httpCompanySettings;

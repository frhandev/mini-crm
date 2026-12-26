import { isMockMode } from '../auth/auth-mode.ts';

import { quotationService as mock } from './mock-quotation-service.ts';

import { httpQuotations } from './http-quotations.ts';

export const quotationService = isMockMode ? mock : httpQuotations;

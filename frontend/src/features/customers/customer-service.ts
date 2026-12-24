import { isMockMode } from '../auth/auth-mode.ts';
import { customerService as mock } from './mock-customer-service.ts';
import { httpCustomers } from './http-customers.ts';

export const customerService = isMockMode ? mock : httpCustomers;

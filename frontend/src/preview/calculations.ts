import type { Item } from '@/types/quotation';
import { quotationTotalAmount } from '../features/quotations/quotation-money.ts';

// Legacy preview adapter. All monetary arithmetic lives in quotation-money.ts.
export const total = (items: Item[]) => quotationTotalAmount(items) ?? NaN;

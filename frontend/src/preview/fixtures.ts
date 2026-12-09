import type { Activity } from '@/types/activity';
import type { Customer } from '@/types/customer';
import type { Quote } from '@/types/quotation';

import { mockMembers } from '@/features/auth/mock-accounts';
import { customerSeed } from '@/features/customers/customer-seed';
import { quotationSeed } from '@/features/quotations/quotation-seed';

// Transitional read-only preview snapshot;
// do not use it for functional writes.
export const customers: Customer[] = customerSeed.map((customer) => ({
  ...customer,
}));

// Transitional preview snapshot.
// Functional reads move to the service in later tasks.
export const quotes: Quote[] = quotationSeed.map((quote) => ({
  ...quote,
  items: quote.items.map((item) => ({
    ...item,
  })),
}));

// Single source of fictional user records.
export const members = mockMembers;

export const activities: Activity[] = customers
  .map((c, i) => ({
    id: c.id,
    user: members[i % 2].name,
    action: 'Müşteri oluşturuldu',
    entity: 'Müşteri',
    description: c.companyName,
    date: c.createdAt,
  }))
  .reverse();

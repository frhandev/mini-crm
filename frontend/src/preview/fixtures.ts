import type { Activity } from '@/types/activity';
import type { Customer } from '@/types/customer';
import type { Quote, Status } from '@/types/quotation';

import { mockMembers } from '@/features/auth/mock-accounts';
import { customerSeed } from '@/features/customers/customer-seed';

const uuid = (group: number, n: number) =>
  `00000000-0000-4000-8000-${String(group * 1000 + n).padStart(12, '0')}`;

// Transitional read-only preview snapshot; do not use it for functional writes.
export const customers: Customer[] = customerSeed.map((customer) => ({ ...customer }));

const services = [
  'Kurulum ve yapılandırma',
  'Tasarım danışmanlığı',
  'Uygulama geliştirme',
  'Teknik eğitim',
  'Sistem analizi',
  'Bakım hizmeti',
];

const statuses: Status[] = ['Accepted', 'Sent', 'Draft', 'Accepted', 'Rejected', 'Sent', 'Draft'];

export const quotes: Quote[] = Array.from({ length: 36 }, (_, i) => ({
  id: uuid(2, i),
  reference: `QUO-2026-${String(i + 1).padStart(4, '0')}`,
  customerId: customers[i % customers.length].id,
  createdAt: new Date(Date.UTC(2026, 5, 2 + Math.floor(i * 5.03), 10)).toISOString(),
  status: statuses[(35 - i) % 7],
  items: [
    {
      description: services[i % 6],
      quantity: 1 + (i % 4),
      unitPrice: 3500 + i * 125,
    },
    {
      description: 'Proje danışmanlığı',
      quantity: 2,
      unitPrice: 1200,
    },
  ],
})).reverse();

// Preserve the empty draft preview scenario.
quotes.find((q) => q.status === 'Draft')!.items = [];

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

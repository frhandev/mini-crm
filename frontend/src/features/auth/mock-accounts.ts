import type { Member } from '@/types/user';

// Fictional accounts for local development only.
export const mockMembers: Member[] = [
  {
    id: '00000000-0000-4000-8000-000000003001',
    name: 'Selin Yalçın',
    email: 'selin@example.com',
    admin: true,
    active: true,
  },
  {
    id: '00000000-0000-4000-8000-000000003002',
    name: 'Mert Öz',
    email: 'mert@example.com',
    admin: false,
    active: true,
  },
  {
    id: '00000000-0000-4000-8000-000000003003',
    name: 'Ayça Deniz',
    email: 'ayca@example.com',
    admin: false,
    active: false,
  },
];

// Public demonstration password.
// Never use real credentials in this module.
export const MOCK_PASSWORD = 'Demo123';

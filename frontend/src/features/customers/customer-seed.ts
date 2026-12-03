import type { Customer } from '@/types/customer';

const firms = [
  'Atlas Teknoloji',
  'Meridyen Bilişim',
  'Anadolu Yazılım',
  'Nova Danışmanlık',
  'Pusula Tasarım',
  'Eksen Mimarlık',
  'Kuzey Lojistik',
  'Mavi Endüstri',
  'Çınar Yapı',
  'Duru İletişim',
  'Ada Otomasyon',
  'Ufuk Enerji',
];

const names = [
  'Deniz Aydın',
  'Ece Arslan',
  'Can Demir',
  'Elif Kaya',
  'Bora Güneş',
  'İpek Akın',
  'Ege Yıldız',
  'Seda Işık',
  'Ali Ersoy',
  'Ela Koç',
  'Cem Acar',
  'Aslı Şen',
];

// Preserve the original fixture identifiers and quotation relationships.
export const customerSeed: readonly Readonly<Customer>[] = firms.map((companyName, i) => ({
  id: `00000000-0000-4000-8000-${String(1000 + i).padStart(12, '0')}`,
  companyName,
  name: names[i],
  email: `iletisim${i + 1}@example.com`,
  phone: `+90 (000) 555 00 ${String(i + 10)}`,
  createdAt: new Date(Date.UTC(2026, 3, i + 1, 9)).toISOString(),
  isArchived: i > 9,
}));

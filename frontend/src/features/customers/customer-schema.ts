import { z } from 'zod';

export const createCustomerSchema = z.object({
  name: z.string().trim().min(1, 'Yetkili adı zorunludur.').max(100, 'En fazla 100 karakter.'),

  companyName: z
    .string()
    .trim()
    .min(1, 'Şirket adı zorunludur.')
    .max(150, 'En fazla 150 karakter.'),

  email: z
    .string()
    .trim()
    .min(1, 'E-posta zorunludur.')
    .max(254, 'En fazla 254 karakter.')
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Geçerli bir e-posta adresi girin.'),

  phone: z.string().trim().min(1, 'Telefon zorunludur.').max(30, 'En fazla 30 karakter.'),
});

export type CreateCustomerFormValues = z.input<typeof createCustomerSchema>;

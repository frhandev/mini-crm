import { z } from 'zod';

// Provisional OD-02 rules: match the existing service,
// not final backend policy.
export const createCustomerSchema = z.object({
  name: z.string().trim().min(1, 'Yetkili adı zorunludur.'),

  companyName: z.string().trim().min(1, 'Şirket adı zorunludur.'),

  email: z
    .string()
    .trim()
    .min(1, 'E-posta zorunludur.')
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Geçerli bir e-posta adresi girin.'),

  phone: z.string().trim().min(1, 'Telefon zorunludur.'),
});

export type CreateCustomerFormValues = z.input<typeof createCustomerSchema>;

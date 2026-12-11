import type { Scenario } from '@/preview/types';
import { ApiError } from './api-error.ts';

export const accountMessages = {
  invalidInput: 'Geçersiz hesap veya şirket bilgileri.',
  name: 'Ad soyad 1–100 karakter olmalıdır.',
  company: 'Şirket adı 1–150 karakter olmalıdır.',
  email: 'Geçerli bir e-posta adresi girin (en fazla 254 karakter).',
  role: 'Geçerli bir rol seçin.',
  duplicateEmail: 'Bu e-posta adresi zaten kullanılıyor.',
  selfRole: 'Kendi yönetici rolünüzü kaldıramazsınız.',
  selfDisable: 'Kendi hesabınızı pasifleştiremezsiniz.',
  lastAdmin: 'En az bir aktif yönetici kalmalıdır.',
  invalidId: 'Geçersiz kullanıcı kimliği.',
} as const;

export function requireObject(input: unknown): asserts input is Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ApiError(400, accountMessages.invalidInput);
  }
}

export function requiredText(value: unknown, max: number, message: string): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw new ApiError(400, message);
  }
  return value.trim();
}

export function normalizeAccountEmail(value: unknown): string {
  const email = requiredText(value, 254, accountMessages.email).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, accountMessages.email);
  }
  return email;
}

export function getAccountError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Oturum açmanız gerekiyor.';
    if (error.status === 403) return 'Bu işlem için yönetici yetkisi gerekir.';
    if (error.status === 404) return 'Kullanıcı bulunamadı.';
    if (error.status === 400 || error.status === 409) {
      const messages: readonly string[] = Object.values(accountMessages);
      if (messages.includes(error.message)) return error.message;
      return error.status === 400
        ? 'Bilgileri kontrol edin.'
        : 'Bu işlem mevcut hesap durumuyla uyumlu değil.';
    }
  }
  return 'İşlem tamamlanamadı. Lütfen tekrar deneyin.';
}

export function runAccountMutation<T>(
  scenario: Scenario,
  action: () => T,
): { status: 'preview' } | { status: 'saved'; value: T } {
  if (scenario !== 'normal') return { status: 'preview' };
  return { status: 'saved', value: action() };
}

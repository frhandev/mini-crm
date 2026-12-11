import type { Page } from '@/app/navigation';
import type { Scenario } from './types';

export const scenarioLabels: Record<Scenario, string> = {
  normal: 'Standart',
  empty: 'Boş',
  error: 'Hata',
  success: 'Başarı bildirimi',
  loading: 'Yükleniyor',
  invalid: 'Doğrulama hatası',
  dirty: 'Kaydedilmemiş değişiklikler',
  renderError: 'Render hatası (geliştirme testi)',
};
export function getAvailableScenarios(page: Page): Scenario[] {
  if (page === 'login') return ['normal', 'loading', 'error', 'invalid'];
  if (page === 'dashboard')
    return import.meta.env.DEV
      ? ['normal', 'empty', 'loading', 'error', 'renderError']
      : ['normal', 'empty', 'loading', 'error'];
  if (['customers', 'quotes'].includes(page)) return ['normal', 'empty', 'loading', 'error'];
  if (page === 'editQuote' || page === 'newQuote')
    return ['normal', 'dirty', 'loading', 'invalid', 'success'];
  if (['quote', 'newCustomer', 'editCustomer'].includes(page))
    return ['normal', 'invalid', 'loading', 'success'];
  if (page === 'users' || page === 'settings')
    return ['normal', 'loading', 'error', 'invalid', 'success'];
  return ['normal'];
}

import type { Page } from './navigation';

const adminOnlyPages: ReadonlySet<Page> = new Set<Page>(['users', 'settings', 'activity']);

export function isAdminPage(page: Page): boolean {
  return adminOnlyPages.has(page);
}

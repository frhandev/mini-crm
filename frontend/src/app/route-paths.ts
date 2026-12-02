import { generatePath, matchRoutes, parsePath } from 'react-router';

import type { Page } from './navigation';

import { managementNavigation } from './navigation-config';

export const routePaths = {
  dashboard: '/dashboard',

  customers: '/customers',
  customer: '/customers/:id',
  newCustomer: '/customers/new',
  editCustomer: '/customers/:id/edit',

  quotes: '/quotations',
  quote: '/quotations/:id',
  newQuote: '/quotations/new',
  editQuote: '/quotations/:id/edit',

  users: '/users',
  settings: '/settings',
  activity: '/activity',
  profile: '/profile',

  login: '/login',

  forbidden: '/403',
  missing: '/404',
  error: '/error',
} as const satisfies Record<Page, string>;

export const pageRoutes = (Object.keys(routePaths) as Page[]).map((page) => ({
  page,
  path: routePaths[page],
}));

export function isAdminPage(page: Page): boolean {
  return managementNavigation.some((item) => item.page === page);
}

export function getMatchedPage(pathname: string): Page {
  if (pathname === '/') {
    return 'dashboard';
  }

  const matches = matchRoutes(pageRoutes, pathname);

  return matches?.[0]?.route.page ?? 'missing';
}

export function getPagePath(page: Page, id?: string): string {
  switch (page) {
    case 'customer':
      return id ? generatePath(routePaths.customer, { id }) : routePaths.customers;

    case 'editCustomer':
      return id ? generatePath(routePaths.editCustomer, { id }) : routePaths.customers;

    case 'quote':
      return id ? generatePath(routePaths.quote, { id }) : routePaths.quotes;

    case 'editQuote':
      return id ? generatePath(routePaths.editQuote, { id }) : routePaths.quotes;

    case 'newQuote':
      return id
        ? `${routePaths.newQuote}?${new URLSearchParams({
            customerId: id,
          }).toString()}`
        : routePaths.newQuote;

    default:
      return routePaths[page];
  }
}

export function getSafeReturnPath(value: unknown): string {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\')
  ) {
    return routePaths.dashboard;
  }

  const { pathname } = parsePath(value);

  if (!pathname || getMatchedPage(pathname) === 'login') {
    return routePaths.dashboard;
  }

  return value;
}

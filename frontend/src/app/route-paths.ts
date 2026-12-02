import { generatePath, matchRoutes } from 'react-router';

import type { Page } from './navigation';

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

  try {
    const baseOrigin = 'https://mini-crm.invalid';

    const target = new URL(value, baseOrigin);

    if (
      target.origin !== baseOrigin ||
      target.pathname.startsWith('//') ||
      getMatchedPage(target.pathname) === 'login'
    ) {
      return routePaths.dashboard;
    }

    return target.pathname + target.search + target.hash;
  } catch {
    return routePaths.dashboard;
  }
}

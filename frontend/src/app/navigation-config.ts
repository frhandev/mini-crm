import {
  LayoutDashboard,
  Contact,
  Files,
  Users,
  Settings,
  History,
  type LucideIcon,
} from 'lucide-react';

import type { Page } from './navigation';

export type NavigationItem = {
  page: Page;
  icon: LucideIcon;
};

export const primaryNavigation = [
  {
    page: 'dashboard',
    icon: LayoutDashboard,
  },
  {
    page: 'customers',
    icon: Contact,
  },
  {
    page: 'quotes',
    icon: Files,
  },
] as const satisfies readonly NavigationItem[];

export const managementNavigation = [
  {
    page: 'users',
    icon: Users,
  },
  {
    page: 'settings',
    icon: Settings,
  },
  {
    page: 'activity',
    icon: History,
  },
] as const satisfies readonly NavigationItem[];

const sectionByPage: Partial<Record<Page, Page>> = {
  customer: 'customers',
  newCustomer: 'customers',
  editCustomer: 'customers',

  quote: 'quotes',
  newQuote: 'quotes',
  editQuote: 'quotes',
};

export function getActiveSection(page: Page): Page {
  return sectionByPage[page] ?? page;
}

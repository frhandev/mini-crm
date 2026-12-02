import { SlidersHorizontal, LogOut } from 'lucide-react';

import { Brand } from '@/components/shared/Brand';

import { pageNames, type Page } from '@/app/navigation';

import {
  primaryNavigation,
  managementNavigation,
  getActiveSection,
  type NavigationItem,
} from '@/app/navigation-config';

import type { Member } from '@/types/user';

import { initials } from '@/lib/formatters';

type AppSidebarProps = {
  page: Page;
  member: Member;
  onNavigate: (page: Page) => void;
  onReview?: () => void;
};

export function AppSidebar({ page, member, onNavigate, onReview }: AppSidebarProps) {
  const activeSection = getActiveSection(page);

  function renderNavigationItems(items: readonly NavigationItem[]) {
    return items.map(({ page: itemPage, icon: Icon }) => {
      const isActive = activeSection === itemPage;

      return (
        <button
          key={itemPage}
          type="button"
          className={'nav-item ' + (isActive ? 'active' : '')}
          aria-current={page === itemPage ? 'page' : isActive ? 'location' : undefined}
          title={pageNames[itemPage]}
          aria-label={pageNames[itemPage]}
          onClick={() => onNavigate(itemPage)}
        >
          <Icon aria-hidden="true" />

          <span>{pageNames[itemPage]}</span>
        </button>
      );
    });
  }

  return (
    <>
      <div className="brand-area">
        <Brand />
      </div>

      <nav aria-label="Ana menü">
        <h2>ÇALIŞMA ALANI</h2>

        {renderNavigationItems(primaryNavigation)}

        {member.admin && (
          <>
            <h2>YÖNETİM</h2>

            {renderNavigationItems(managementNavigation)}
          </>
        )}
      </nav>

      <div className="sidebar-end">
        {onReview && (
          <button
            type="button"
            className="nav-item"
            title="Tasarım önizlemesi"
            aria-label="Tasarım önizlemesi"
            onClick={onReview}
          >
            <SlidersHorizontal aria-hidden="true" />

            <span>Tasarım önizlemesi</span>
          </button>
        )}

        <div className="account">
          <button
            type="button"
            title="Profilim"
            aria-label="Profilim"
            onClick={() => onNavigate('profile')}
          >
            <span className="avatar">{initials(member.name)}</span>

            <span>
              <b>{member.name}</b>

              <small>{member.admin ? 'Yönetici' : 'Satış çalışanı'}</small>
            </span>
          </button>

          <button
            type="button"
            title="Çıkış yap"
            aria-label="Çıkış yap"
            onClick={() => onNavigate('login')}
          >
            <LogOut size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </>
  );
}

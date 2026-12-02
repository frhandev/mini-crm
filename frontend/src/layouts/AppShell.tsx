import { useState, type ReactNode } from 'react';

import type { Go, Page } from '@/app/navigation';

import type { Member } from '@/types/user';

import { Modal } from '@/components/shared/Modal';

import { AppSidebar } from './components/AppSidebar';
import { AppTopbar } from './components/AppTopbar';

type AppShellProps = {
  page: Page;
  member: Member;
  go: Go;
  review: () => void;
  children: ReactNode;
};

export function Shell({ page, member, go, review, children }: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);

  const [mobile, setMobile] = useState(false);

  function handleNavigate(nextPage: Page) {
    setMobile(false);

    go(nextPage);
  }

  function handleReview() {
    setMobile(false);

    review();
  }

  function toggleSidebar() {
    setCollapsed((previous) => !previous);
  }

  return (
    <div className={'shell ' + (collapsed ? 'collapsed' : '')}>
      <a className="skip" href="#content">
        İçeriğe geç
      </a>

      <aside id="app-sidebar">
        <AppSidebar
          page={page}
          member={member}
          onNavigate={handleNavigate}
          onReview={handleReview}
        />
      </aside>

      {mobile && (
        <Modal title="Gezinme" drawer close={() => setMobile(false)}>
          <AppSidebar
            page={page}
            member={member}
            onNavigate={handleNavigate}
            onReview={handleReview}
          />
        </Modal>
      )}

      <div className="workspace">
        <AppTopbar
          page={page}
          member={member}
          collapsed={collapsed}
          mobileOpen={mobile}
          onToggleSidebar={toggleSidebar}
          onOpenMobileNavigation={() => setMobile(true)}
          onNavigate={handleNavigate}
        />

        <main id="content" className="content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}

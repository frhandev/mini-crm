import { DropdownMenu } from 'radix-ui';

import {
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  ChevronDown,
  ChevronRight,
  LogOut,
  UserRound,
  PanelsTopLeft,
} from 'lucide-react';

import { Button } from '@/components/ui/button';

import { pageNames, type Page } from '@/app/navigation';

import type { Member } from '@/types/user';

import { initials } from '@/lib/formatters';

type AppTopbarProps = {
  page: Page;
  member: Member;
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleSidebar: () => void;
  onOpenMobileNavigation: () => void;
  onNavigate: (page: Page) => void;
};

export function AppTopbar({
  page,
  member,
  collapsed,
  mobileOpen,
  onToggleSidebar,
  onOpenMobileNavigation,
  onNavigate,
}: AppTopbarProps) {
  return (
    <header className="topbar">
      <button
        type="button"
        className="mobile-toggle"
        aria-label="Menüyü aç"
        aria-haspopup="dialog"
        aria-expanded={mobileOpen}
        onClick={onOpenMobileNavigation}
      >
        <Menu aria-hidden="true" />
      </button>

      <button
        type="button"
        className="desktop-toggle"
        aria-label={collapsed ? 'Menüyü genişlet' : 'Menüyü daralt'}
        aria-expanded={!collapsed}
        aria-controls="app-sidebar"
        onClick={onToggleSidebar}
      >
        {collapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
      </button>

      <nav aria-label="Sayfa yolu" className="crumb">
        <PanelsTopLeft size={15} aria-hidden="true" />

        <span>Çalışma alanı</span>

        <ChevronRight size={13} aria-hidden="true" />

        <b aria-current="page">{pageNames[page]}</b>
      </nav>

      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button type="button" className="profile-menu" variant="ghost" aria-label="Hesap menüsü">
            <span className="avatar">{initials(member.name)}</span>

            <ChevronDown size={14} aria-hidden="true" />
          </Button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" className="menu">
            <DropdownMenu.Item onSelect={() => onNavigate('profile')}>
              <UserRound aria-hidden="true" />
              Profilim
            </DropdownMenu.Item>

            <DropdownMenu.Item onSelect={() => onNavigate('login')}>
              <LogOut aria-hidden="true" />
              Çıkış yap
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </header>
  );
}

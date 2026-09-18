'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';

import { logout } from '@/app/actions';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';

export type AdminNavItem = {
  href: string;
  label: string;
  icon: ReactNode;
};

function NavOverviewIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  );
}

function NavUsersIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function NavReviewIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="m9 14 2 2 4-4" />
    </svg>
  );
}

function NavContributorIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function HomeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <line x1="4" y1="7" x2="20" y2="7" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="17" x2="20" y2="17" />
    </svg>
  );
}

function CollapseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <polyline points="11 17 6 12 11 7" />
      <polyline points="18 17 13 12 18 7" />
    </svg>
  );
}

function ExpandIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <polyline points="13 17 18 12 13 7" />
      <polyline points="6 17 11 12 6 7" />
    </svg>
  );
}

export const adminNavIcons = {
  overview: <NavOverviewIcon />,
  users: <NavUsersIcon />,
  review: <NavReviewIcon />,
  contributor: <NavContributorIcon />,
};

function SidebarToggleButton({
  collapsed,
  onToggle,
  className,
}: {
  collapsed: boolean;
  onToggle: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={!collapsed}
      aria-controls="admin-sidebar"
      aria-label={collapsed ? 'Tampilkan sidebar' : 'Sembunyikan sidebar'}
      title={collapsed ? 'Tampilkan sidebar' : 'Sembunyikan sidebar'}
      className={`inline-flex items-center justify-center rounded-full p-2 text-slate-600 transition hover:bg-slate-100 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${className ?? ''}`}
    >
      {collapsed ? <ExpandIcon /> : <MenuIcon />}
    </button>
  );
}

export function AdminShell({
  navItems,
  children,
}: {
  navItems: AdminNavItem[];
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();
  const toggle = () => setCollapsed((value) => !value);

  return (
    <div className="min-h-screen bg-canvas lg:flex">
      <aside
        id="admin-sidebar"
        className={`hidden shrink-0 transition-[width] duration-200 lg:block ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="sticky top-0 flex h-screen flex-col gap-6 overflow-hidden bg-surface-dark p-4 text-white">
          <div className={`flex items-center gap-2 ${collapsed ? 'flex-col' : ''}`}>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-white">CPNS Simulator</p>
                <p className="mt-0.5 text-xs text-slate-400">Admin monitoring</p>
                <div className="mt-2">
                  <Badge tone="info">Superuser</Badge>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={toggle}
              aria-expanded={!collapsed}
              aria-controls="admin-sidebar"
              aria-label={collapsed ? 'Tampilkan sidebar' : 'Sembunyikan sidebar'}
              title={collapsed ? 'Tampilkan sidebar' : 'Sembunyikan sidebar'}
              className="inline-flex shrink-0 items-center justify-center rounded-full p-2 text-slate-300 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
            >
              {collapsed ? <ExpandIcon /> : <CollapseIcon />}
            </button>
          </div>
          <nav aria-label="Navigasi admin" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const isActive = !item.href.includes('#') && pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-label={item.label}
                  title={collapsed ? item.label : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 ${
                    collapsed ? 'justify-center px-0' : ''
                  } ${
                    isActive
                      ? 'bg-accent text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span aria-hidden className="shrink-0">
                    {item.icon}
                  </span>
                  {!collapsed && <span className="whitespace-nowrap">{item.label}</span>}
                </Link>
              );
            })}
          </nav>
          <div className="mt-auto flex flex-col gap-2">
            <Link
              href="/"
              aria-label="Beranda"
              title={collapsed ? 'Beranda' : undefined}
              className={buttonClasses(
                'secondary',
                'md',
                `w-full border-slate-700 ${collapsed ? 'px-0' : ''}`,
              )}
            >
              <span aria-hidden>
                <HomeIcon />
              </span>
              {!collapsed && <span>Beranda</span>}
            </Link>
            <form action={logout}>
              <Button
                type="submit"
                variant="secondary"
                aria-label="Logout"
                title={collapsed ? 'Logout' : undefined}
                className={`w-full ${collapsed ? 'px-0' : ''}`}
              >
                <span aria-hidden>
                  <LogoutIcon />
                </span>
                {!collapsed && <span>Logout</span>}
              </Button>
            </form>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2">
              <span className="hidden lg:inline-flex">
                <SidebarToggleButton collapsed={collapsed} onToggle={toggle} />
              </span>
              <p className="text-sm font-bold text-ink lg:hidden">Admin monitoring</p>
            </div>
            <nav
              aria-label="Navigasi admin"
              className="flex gap-1 overflow-x-auto lg:hidden"
            >
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-ink"
                >
                  <span aria-hidden className="[&>svg]:h-4 [&>svg]:w-4">
                    {item.icon}
                  </span>
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex shrink-0 items-center gap-2 lg:hidden">
              <Link href="/" className={buttonClasses('ghost', 'sm')}>
                Beranda
              </Link>
              <form action={logout}>
                <Button type="submit" variant="secondary" size="sm">
                  Logout
                </Button>
              </form>
            </div>
          </div>
        </div>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}

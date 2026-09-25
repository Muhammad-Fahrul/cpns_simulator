'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { logout } from '@/app/actions';
import { Button } from '@/components/ui/Button';

export type AdminIconName =
  | 'overview'
  | 'users'
  | 'review'
  | 'contributor'
  | 'dashboard'
  | 'add'
  | 'upload'
  | 'access';

export type AdminNavItem = {
  href: string;
  label: string;
  icon: AdminIconName;
  /** Bila true, hanya path persis yang aktif (untuk item root seperti /admin). */
  exact?: boolean;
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

function NavDashboardIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <line x1="3" y1="9" x2="21" y2="9" />
      <line x1="9" y1="21" x2="9" y2="9" />
    </svg>
  );
}

function NavAddIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <line x1="12" y1="8" x2="12" y2="16" />
      <line x1="8" y1="12" x2="16" y2="12" />
    </svg>
  );
}

function NavUploadIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
}

function NavAccessIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="8" cy="15" r="4" />
      <path d="m10.85 12.15 8.5-8.5" />
      <path d="m18 5 2 2" />
      <path d="m15 8 2 2" />
    </svg>
  );
}

function GraduationCapIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" />
      <path d="M22 10v6" />
      <path d="M6 12.5V16a6 6 0 0 0 12 0v-3.5" />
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

export const NAV_ICONS: Record<AdminIconName, () => ReactNode> = {
  overview: NavOverviewIcon,
  users: NavUsersIcon,
  review: NavReviewIcon,
  contributor: NavContributorIcon,
  dashboard: NavDashboardIcon,
  add: NavAddIcon,
  upload: NavUploadIcon,
  access: NavAccessIcon,
};

function NavItemIcon({ name, className }: { name: AdminIconName; className?: string }) {
  const Icon = NAV_ICONS[name];
  return (
    <span aria-hidden className={`shrink-0 ${className ?? ''}`}>
      <Icon />
    </span>
  );
}

export function AdminShell({
  navItems,
  userName,
  roleLabel,
  children,
}: {
  navItems: AdminNavItem[];
  userName: string | null;
  roleLabel?: string;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [profilePos, setProfilePos] = useState<{
    left: number;
    bottom: number;
    path: string;
  } | null>(null);
  const avatarRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const toggle = () => setCollapsed((value) => !value);
  // Exact match, atau route bersarang di bawah item non-root
  // (mis. /admin/review/[id] menyorot Review Soal, tapi semua halaman
  // tetap di Overview hanya bila persis di /admin).
  const isActiveItem = (item: AdminNavItem) =>
    pathname === item.href ||
    (!item.exact && item.href !== '/admin' && pathname.startsWith(`${item.href}/`));
  const activeItem =
    navItems.find((item) => pathname === item.href) ??
    navItems.find((item) => isActiveItem(item));
  const displayRole = roleLabel ?? 'Superuser';
  const initial = userName?.trim()?.[0]?.toUpperCase() ?? '?';

  const openProfile = () => {
    const rect = avatarRef.current?.getBoundingClientRect();
    if (rect) {
      setProfilePos({
        left: rect.right + 8,
        bottom: window.innerHeight - rect.bottom,
        path: pathname,
      });
    }
  };
  const closeProfile = () => setProfilePos(null);
  // Panel hanya tampil selama route tidak berubah sejak dibuka.
  const showProfile = profilePos !== null && profilePos.path === pathname;

  useEffect(() => {
    if (!showProfile) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeProfile();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showProfile]);

  return (
    <div className="min-h-screen bg-canvas lg:flex">
      <aside
        id="admin-sidebar"
        className={`hidden shrink-0 transition-[width] duration-200 lg:block ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="sticky top-0 flex h-screen flex-col gap-6 overflow-hidden bg-surface-dark p-4 text-white">
          <div
            className={`flex items-center gap-2 px-2 ${collapsed ? 'justify-center' : 'justify-between'}`}
          >
            {!collapsed && (
              <span
                role="img"
                aria-label="CPNS Simulator"
                title="CPNS Simulator"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-white"
              >
                <GraduationCapIcon />
              </span>
            )}
            <button
              type="button"
              onClick={toggle}
              aria-expanded={!collapsed}
              aria-controls="admin-sidebar"
              aria-label={collapsed ? 'Tampilkan sidebar' : 'Sembunyikan sidebar'}
              title={collapsed ? 'Tampilkan sidebar' : 'Sembunyikan sidebar'}
              className="inline-flex shrink-0 items-center justify-center rounded-full p-2 text-slate-300 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {collapsed ? <ExpandIcon /> : <CollapseIcon />}
            </button>
          </div>
          <nav aria-label="Navigasi admin" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const isActive = isActiveItem(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-label={item.label}
                  title={collapsed ? item.label : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex items-center gap-3 rounded-xl px-2 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                    collapsed ? 'justify-center px-0' : ''
                  } ${isActive ? 'text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'} ${
                    collapsed && isActive
                      ? 'after:absolute after:bottom-1 after:left-1/2 after:h-0.5 after:w-8 after:-translate-x-1/2 after:rounded-full after:bg-accent'
                      : ''
                  }`}
                >
                  <NavItemIcon name={item.icon} />
                  {!collapsed && (
                    <span className="relative whitespace-nowrap">
                      {item.label}
                      {isActive && (
                        <span
                          aria-hidden
                          className="absolute -bottom-0.5 left-0 h-0.5 w-8 rounded-full bg-accent"
                        />
                      )}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
          <div className="mt-auto">
            {!collapsed ? (
              <div className="flex items-center gap-2 px-2">
                <span
                  aria-hidden
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-sm font-bold text-white"
                >
                  {initial}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-white">
                    {userName ?? 'Superuser'}
                  </span>
                  <span className="block text-xs text-slate-400">{displayRole}</span>
                </span>
                <form action={logout}>
                  <button
                    type="submit"
                    aria-label="Logout"
                    title="Logout"
                    className="inline-flex shrink-0 items-center justify-center rounded-full p-2 text-slate-300 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <LogoutIcon />
                  </button>
                </form>
              </div>
            ) : (
              <div className="relative flex justify-center">
                <button
                  ref={avatarRef}
                  type="button"
                  onClick={() => (showProfile ? closeProfile() : openProfile())}
                  aria-expanded={showProfile}
                  aria-haspopup="menu"
                  aria-label={`Menu profil ${displayRole.toLowerCase()}`}
                  title={userName ?? 'Superuser'}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-sm font-bold text-white transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <span aria-hidden>{initial}</span>
                </button>
                {showProfile && profilePos && (
                  <>
                    <button
                      type="button"
                      aria-label="Tutup menu profil"
                      onClick={closeProfile}
                      className="fixed inset-0 z-40 cursor-default bg-transparent"
                    />
                    <div
                      role="menu"
                      aria-label={`Profil ${displayRole.toLowerCase()}`}
                      className="fixed z-50 w-52 rounded-xl border border-slate-700 bg-slate-800 p-3 text-white shadow-xl"
                      style={{ left: profilePos.left, bottom: profilePos.bottom }}
                    >
                      <p className="truncate text-sm font-semibold">
                        {userName ?? 'Superuser'}
                      </p>
                      <p className="text-xs text-slate-400">{displayRole}</p>
                      <form action={logout} className="mt-2">
                        <button
                          type="submit"
                          className="flex w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-slate-900 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        >
                          <span aria-hidden>
                            <LogoutIcon />
                          </span>
                          <span>Logout</span>
                        </button>
                      </form>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <p className="text-sm font-bold text-ink">{activeItem?.label ?? 'Admin'}</p>
            <nav
              aria-label="Navigasi admin"
              className="flex gap-1 overflow-x-auto lg:hidden"
            >
              {navItems.map((item) => {
                const isActive = isActiveItem(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition hover:bg-slate-100 hover:text-ink ${
                      isActive ? 'text-ink' : 'text-slate-600'
                    }`}
                  >
                    <NavItemIcon name={item.icon} className="[&>svg]:h-4 [&>svg]:w-4" />
                    <span className="relative whitespace-nowrap">
                      {item.label}
                      {isActive && (
                        <span
                          aria-hidden
                          className="absolute -bottom-0.5 left-0 h-0.5 w-8 rounded-full bg-accent"
                        />
                      )}
                    </span>
                  </Link>
                );
              })}
            </nav>
            <div className="ml-auto flex shrink-0 items-center gap-2 lg:hidden">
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

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { logout } from '@/app/actions';
import NotificationBell from '@/components/NotificationBell';

const NAV_ITEMS = [
  { href: '/contributor/questions', label: 'Soal saya' },
  { href: '/contributor/questions/new', label: 'Tambah soal' },
  { href: '/contributor/questions/import', label: 'Import soal' },
  { href: '/contributor/access', label: 'Kelola akses' },
] as const;

function isActiveItem(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function ContributorShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-canvas">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-2 gap-y-1 px-4 py-3 sm:px-6">
          <Link href="/contributor/questions" className="text-base font-bold text-ink">
            Ruang Kontributor
          </Link>
          <nav aria-label="Navigasi kontributor" className="flex items-center gap-1 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const isActive = isActiveItem(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition hover:bg-slate-100 ${
                    isActive ? 'text-ink' : 'text-ink-muted'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden
                      className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-accent"
                    />
                  )}
                </Link>
              );
            })}
            <Link
              href="/"
              className="whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium text-ink-muted transition hover:bg-slate-100 hover:text-ink"
            >
              Beranda
            </Link>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <NotificationBell />
            <form action={logout}>
              <button
                type="submit"
                className="rounded-full border border-ink bg-white px-4 py-1.5 text-sm font-medium text-ink transition hover:bg-slate-100"
              >
                Logout
              </button>
            </form>
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}

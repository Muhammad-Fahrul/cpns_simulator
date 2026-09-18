import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { logout } from '@/app/actions';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';
import { createClient } from '@/lib/supabase/server';

const NAV_ITEMS = [
  { href: '/admin#overview', label: 'Overview' },
  { href: '/admin/users', label: 'Users' },
  { href: '/admin#review', label: 'Review Soal' },
  { href: '/admin#kontributor', label: 'Kontributor' },
] as const;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profileError || profile?.role !== 'superuser') {
    redirect('/');
  }

  return (
    <div className="min-h-screen bg-slate-100 lg:flex">
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 flex h-screen flex-col gap-6 bg-slate-900 p-6 text-white">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-blue-300">
              CPNS Simulator
            </p>
            <h1 className="mt-1 text-xl font-bold">Admin monitoring</h1>
            <div className="mt-3">
              <Badge tone="info">Superuser</Badge>
            </div>
          </div>
          <nav aria-label="Navigasi admin" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-xl px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-2">
            <Link href="/" className={buttonClasses('secondary', 'md', 'w-full border-slate-700')}>
              Beranda
            </Link>
            <form action={logout}>
              <Button type="submit" variant="secondary" className="w-full">
                Logout
              </Button>
            </form>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <p className="text-sm font-bold text-slate-900 lg:hidden">Admin monitoring</p>
            <nav
              aria-label="Navigasi admin"
              className="flex gap-1 overflow-x-auto lg:hidden"
            >
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex shrink-0 items-center gap-2">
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

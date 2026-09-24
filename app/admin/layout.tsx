import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { AdminShell } from '@/components/admin/AdminShell';
import { createClient } from '@/lib/supabase/server';

const NAV_ITEMS = [
  { href: '/admin', label: 'Overview', icon: 'overview' },
  { href: '/admin/users', label: 'Users', icon: 'users' },
  { href: '/admin/review', label: 'Review Soal', icon: 'review' },
  { href: '/admin/import', label: 'Import Soal', icon: 'review' },
  { href: '/admin/kontributor', label: 'Kontributor', icon: 'contributor' },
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
    .select('role, nama')
    .eq('id', user.id)
    .single();

  if (profileError || profile?.role !== 'superuser') {
    redirect('/');
  }

  return (
    <AdminShell navItems={[...NAV_ITEMS]} userName={profile.nama ?? null}>
      {children}
    </AdminShell>
  );
}

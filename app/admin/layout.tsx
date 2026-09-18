import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { AdminShell, adminNavIcons } from '@/components/admin/AdminShell';
import { createClient } from '@/lib/supabase/server';

const NAV_ITEMS = [
  { href: '/admin#overview', label: 'Overview', icon: adminNavIcons.overview },
  { href: '/admin/users', label: 'Users', icon: adminNavIcons.users },
  { href: '/admin#review', label: 'Review Soal', icon: adminNavIcons.review },
  { href: '/admin#kontributor', label: 'Kontributor', icon: adminNavIcons.contributor },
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

  return <AdminShell navItems={[...NAV_ITEMS]}>{children}</AdminShell>;
}

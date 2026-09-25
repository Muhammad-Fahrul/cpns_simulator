import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { AdminShell } from '@/components/admin/AdminShell';
import { createClient } from '@/lib/supabase/server';

const NAV_ITEMS = [
  { href: '/contributor', label: 'Dashboard', icon: 'dashboard', exact: true },
  { href: '/contributor/questions', label: 'Soal saya', icon: 'review' },
  { href: '/contributor/questions/new', label: 'Tambah soal', icon: 'add' },
  { href: '/contributor/questions/import', label: 'Import soal', icon: 'upload' },
  { href: '/contributor/access', label: 'Kelola akses', icon: 'access' },
] as const;

export default async function ContributorLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('nama')
    .eq('id', user.id)
    .maybeSingle();

  return (
    <AdminShell navItems={[...NAV_ITEMS]} userName={profile?.nama ?? null} roleLabel="Kontributor">
      {children}
    </AdminShell>
  );
}

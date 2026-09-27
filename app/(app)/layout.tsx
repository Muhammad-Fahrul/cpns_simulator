import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { AdminShell } from '@/components/admin/AdminShell';
import { appNavItems, appRoleLabel } from '@/lib/nav';
import { createClient } from '@/lib/supabase/server';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const [{ data: profile }, { data: approvedApplication }] = await Promise.all([
    supabase.from('profiles').select('nama').eq('id', user.id).maybeSingle(),
    supabase
      .from('contributor_applications')
      .select('id')
      .eq('user_id', user.id)
      .eq('status', 'approved')
      .maybeSingle(),
  ]);

  const approved = Boolean(approvedApplication);

  return (
    <AdminShell
      navItems={appNavItems(approved)}
      userName={profile?.nama ?? null}
      roleLabel={appRoleLabel(approved)}
    >
      {children}
    </AdminShell>
  );
}

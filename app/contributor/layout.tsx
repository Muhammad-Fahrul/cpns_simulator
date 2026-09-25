import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import ContributorShell from '@/components/contributor/ContributorShell';
import { createClient } from '@/lib/supabase/server';

export default async function ContributorLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  return <ContributorShell>{children}</ContributorShell>;
}

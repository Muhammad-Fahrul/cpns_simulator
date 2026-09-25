import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';

import { AdminShell, type AdminNavItem } from '@/components/admin/AdminShell';
import { createClient } from '@/lib/supabase/server';

const BASE_ITEMS: AdminNavItem[] = [
  { href: '/', label: 'Dashboard', icon: 'dashboard', exact: true },
  { href: '/ujian', label: 'Ujian', icon: 'overview' },
  { href: '/history', label: 'Riwayat', icon: 'review' },
  { href: '/notifications', label: 'Notifikasi', icon: 'inbox' },
];

const CONTRIBUTOR_ITEMS: AdminNavItem[] = [
  { href: '/contributor/questions', label: 'Soal saya', icon: 'review' },
  { href: '/contributor/questions/new', label: 'Tambah soal', icon: 'add' },
  { href: '/contributor/questions/import', label: 'Import soal', icon: 'upload' },
  { href: '/contributor/access', label: 'Kelola akses', icon: 'access' },
];

const APPLY_ITEM: AdminNavItem = {
  href: '/contributor/apply',
  label: 'Pengajuan',
  icon: 'contributor',
};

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

  const navItems = approvedApplication
    ? [...BASE_ITEMS, ...CONTRIBUTOR_ITEMS]
    : [...BASE_ITEMS, APPLY_ITEM];

  return (
    <AdminShell
      navItems={navItems}
      userName={profile?.nama ?? null}
      roleLabel={approvedApplication ? 'Kontributor' : 'Peserta'}
    >
      {children}
    </AdminShell>
  );
}

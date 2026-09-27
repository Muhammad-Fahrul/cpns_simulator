import type { AdminNavItem } from '@/components/admin/AdminShell';

export function appNavItems(approved: boolean): AdminNavItem[] {
  const base: AdminNavItem[] = [
    { href: '/', label: 'Dashboard', icon: 'dashboard', exact: true },
    { href: '/quiz', label: 'Ujian', icon: 'overview' },
    { href: '/history', label: 'Riwayat', icon: 'review' },
    { href: '/notifications', label: 'Notifikasi', icon: 'inbox' },
  ];

  if (approved) {
    return [
      ...base,
      { href: '/contributor/questions', label: 'Soal saya', icon: 'review' },
      { href: '/contributor/questions/new', label: 'Tambah soal', icon: 'add' },
      { href: '/contributor/questions/import', label: 'Import soal', icon: 'upload' },
      { href: '/contributor/access', label: 'Kelola akses', icon: 'access' },
    ];
  }

  return [...base, { href: '/contributor/apply', label: 'Pengajuan', icon: 'contributor' }];
}

export function appRoleLabel(approved: boolean): string {
  return approved ? 'Kontributor' : 'Peserta';
}

import { redirect } from 'next/navigation';

// Dashboard kontributor pindah ke `/` (akses via sana saja).
export default function ContributorIndexPage() {
  redirect('/');
}

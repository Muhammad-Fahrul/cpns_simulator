import { redirect } from 'next/navigation';

// Browsing cluster pindah ke /ujian.
export default function ClustersIndexPage() {
  redirect('/ujian');
}

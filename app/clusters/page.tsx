import { redirect } from 'next/navigation';

// Browsing cluster pindah ke /quiz.
export default function ClustersIndexPage() {
  redirect('/quiz');
}

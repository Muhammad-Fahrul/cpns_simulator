import { redirect } from 'next/navigation';

// Listing ujian pindah ke /quiz.
export default function UjianIndexPage() {
  redirect('/quiz');
}

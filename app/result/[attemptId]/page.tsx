import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { createClient } from '@/lib/supabase/server';

type ResultPageProps = {
  params: Promise<{ attemptId: string }>;
};

export default async function ResultPage({ params }: ResultPageProps) {
  const { attemptId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: attempt, error } = await supabase
    .from('attempts')
    .select('id, total_questions, correct_answers, score, completed_at, categories(code, name)')
    .eq('id', attemptId)
    .single();

  if (error || !attempt) {
    notFound();
  }

  const category = Array.isArray(attempt.categories)
    ? attempt.categories[0]
    : attempt.categories;

  return (
    <main className="min-h-screen bg-slate-100 px-6 py-10">
      <div className="mx-auto max-w-2xl rounded-2xl bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-widest text-blue-600">
          Hasil latihan
        </p>
        <h1 className="mt-3 text-3xl font-bold text-slate-900">
          {category?.code ?? 'Kategori'}
        </h1>
        <p className="mt-8 text-6xl font-bold text-blue-600">{attempt.score}</p>
        <p className="mt-2 text-slate-600">Nilai akhir</p>
        <p className="mt-6 text-slate-700">
          Jawaban benar: {attempt.correct_answers} dari {attempt.total_questions}
        </p>
        <Link
          href="/"
          className="mt-8 inline-block rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700"
        >
          Kembali ke kategori
        </Link>
      </div>
    </main>
  );
}

import { notFound, redirect } from 'next/navigation';

import QuizQuestionForm from '@/components/QuizQuestionForm';
import { logout } from '@/app/actions';
import { createClient } from '@/lib/supabase/server';

type QuizPageProps = {
  params: Promise<{ category: string }>;
};

export default async function QuizPage({ params }: QuizPageProps) {
  const { category } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: categoryData, error: categoryError } = await supabase
    .from('categories')
    .select('id, code, name')
    .eq('code', category)
    .single();

  if (categoryError || !categoryData) {
    notFound();
  }

  const { data: questions, error: questionsError } = await supabase
    .from('questions')
    .select('id, question, option_a, option_b, option_c, option_d, option_e')
    .eq('category_id', categoryData.id)
    .order('created_at');

  if (questionsError) {
    throw new Error(`Gagal memuat soal: ${questionsError.message}`);
  }

  return (
    <main className="min-h-screen bg-slate-100 px-6 py-10">
      <div className="mx-auto max-w-3xl rounded-2xl bg-white p-8 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-blue-600">
              Latihan soal
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">
              {categoryData.code} · {categoryData.name}
            </h1>
          </div>
          <form action={logout}>
            <button type="submit" className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
              Logout
            </button>
          </form>
        </div>

        {questions.length > 0 ? (
          <QuizQuestionForm categoryCode={categoryData.code} questions={questions} />
        ) : (
          <p className="mt-8 rounded-lg bg-amber-50 p-4 text-amber-800">
            Belum ada soal untuk kategori ini.
          </p>
        )}
      </div>
    </main>
  );
}

import { notFound, redirect } from 'next/navigation';

import QuizQuestionForm from '@/components/QuizQuestionForm';
import { createClient } from '@/lib/supabase/server';

type FilteredQuizPageProps = {
  params: Promise<{ category: string; sub: string }>;
};

const MAX_FOCUS_QUESTIONS = 100;

export default async function FilteredQuizPage({ params }: FilteredQuizPageProps) {
  const { category, sub } = await params;
  const subcategory = decodeURIComponent(sub);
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

  // Hanya soal approved yang boleh dibaca user ini (RLS read-authorized);
  // RPC submit menilai ulang keanggotaan filter + akses secara mandiri.
  const { data: questions, error: questionsError } = await supabase
    .from('questions')
    .select('id, pertanyaan, subcategory, image_url, image_alt_text, question_options(id, label, teks, image_url)')
    .eq('category_id', categoryData.id)
    .ilike('subcategory', subcategory)
    .eq('status', 'approved')
    .order('created_at')
    .range(0, MAX_FOCUS_QUESTIONS - 1);

  if (questionsError) {
    throw new Error(`Gagal memuat soal fokus: ${questionsError.message}`);
  }

  const filtered = (questions ?? []).filter(
    (q) => q.subcategory?.toLowerCase() === subcategory.toLowerCase(),
  );

  return (
    <main className="min-h-screen bg-canvas px-[1cm] py-8">
      <div className="space-y-6">
      {filtered.length > 0 ? (
        <QuizQuestionForm
          categoryCode={categoryData.code}
          clusterOwnerId={null}
          questions={filtered}
          filterSubcategory={subcategory}
        />
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm text-ink-muted">
            Tidak ada soal aksesibel pada subkategori ini.
          </p>
        </div>
      )}
      </div>
    </main>
  );
}

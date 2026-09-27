import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import QuizQuestionForm from '@/components/QuizQuestionForm';
import { createClient } from '@/lib/supabase/server';

type QuizPageProps = {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ owner?: string }>;
};

export default async function QuizPage({ params, searchParams }: QuizPageProps) {
  const { category } = await params;
  const { owner } = await searchParams;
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

  const { data: clusters, error: clustersError } = await supabase
    .from('question_clusters')
    .select('owner_id, category_id, category_code, category_name, owner_name, question_count')
    .eq('category_id', categoryData.id)
    .order('owner_name');

  if (clustersError) {
    throw new Error(`Gagal memuat cluster soal: ${clustersError.message}`);
  }

  const selectedOwner = owner === 'public' ? null : owner || undefined;
  const selectedCluster = owner
    ? clusters?.find((cluster) => (cluster.owner_id ?? null) === selectedOwner)
    : undefined;

  if (owner && !selectedCluster) {
    notFound();
  }

  // Tanpa owner: pilih cluster di listing /quiz.
  if (!selectedCluster) {
    redirect('/quiz');
  }

  const { data: questions, error: questionsError } = selectedCluster
    ? await (selectedOwner
        ? supabase
            .from('questions')
            .select('id, pertanyaan, image_url, image_alt_text, question_options(id, label, teks, image_url)')
            .eq('category_id', categoryData.id)
            .eq('contributor_id', selectedOwner)
            .eq('status', 'approved')
            .order('created_at')
        : supabase
            .from('questions')
            .select('id, pertanyaan, image_url, image_alt_text, question_options(id, label, teks, image_url)')
            .eq('category_id', categoryData.id)
            .is('contributor_id', null)
            .eq('status', 'approved')
            .order('created_at'))
    : { data: [], error: null };

  if (questionsError) {
    throw new Error(`Gagal memuat soal: ${questionsError.message}`);
  }

  return (
    <main className="min-h-screen bg-canvas px-6 py-10">
      <div className="mx-auto max-w-3xl">
        <div>
          <Link href="/quiz" className="text-sm font-medium text-ink-muted transition hover:text-ink">
            ← Ujian
          </Link>
        </div>

        {selectedOwner && !questions?.length ? (
          <div className="mt-8 rounded-lg bg-amber-50 p-4 text-amber-800">
            Akses ke cluster ini belum tersedia atau seluruh soalnya sudah tidak aktif.
          </div>
        ) : questions && questions.length > 0 ? (
          <QuizQuestionForm
            categoryCode={categoryData.code}
            clusterOwnerId={selectedOwner ?? 'public'}
            questions={questions}
          />
        ) : (
          <p className="mt-8 rounded-lg bg-amber-50 p-4 text-amber-800">
            Belum ada soal untuk kategori ini.
          </p>
        )}
      </div>
    </main>
  );
}

import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { createClient } from '@/lib/supabase/server';
import { QuestionReviewCard } from '@/components/admin/QuestionReviewCard';

type ReviewPageProps = {
  params: Promise<{ contributorId: string }>;
};

export default async function ContributorReviewPage({ params }: ReviewPageProps) {
  const { contributorId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profileError || profile?.role !== 'superuser') {
    redirect('/');
  }

  const [contributorResult, questionsResult, pendingCountResult] = await Promise.all([
    supabase.from('profiles').select('id, nama, email').eq('id', contributorId).maybeSingle(),
    supabase
      .from('questions')
      .select(
        'id, pertanyaan, subcategory, konteks, pembahasan, image_url, image_alt_text, contributor_id, submitted_at, status, categories(code, name), question_options(id, label, teks, is_kunci_jawaban, indikator_kualitas, skor, urutan), question_images(id, image_url, label, urutan)',
      )
      .eq('contributor_id', contributorId)
      .eq('status', 'pending_review')
      .order('submitted_at', { ascending: true })
      .range(0, 99),
    supabase
      .from('questions')
      .select('id', { count: 'exact', head: true })
      .eq('contributor_id', contributorId)
      .eq('status', 'pending_review'),
  ]);

  if (contributorResult.error || questionsResult.error || pendingCountResult.error) {
    throw new Error(
      `Gagal memuat review contributor: ${
        contributorResult.error?.message ??
        questionsResult.error?.message ??
        pendingCountResult.error?.message
      }`,
    );
  }
  if (!contributorResult.data) {
    notFound();
  }
  const contributorName = contributorResult.data.nama ?? 'Contributor';
  const pendingTotal = pendingCountResult.count ?? questionsResult.data.length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <Link href="/admin" className="text-sm font-medium text-blue-700 hover:underline">
            ← Kembali ke dashboard
          </Link>
          <h1 className="mt-3 text-2xl font-bold text-slate-900 sm:text-3xl">
            Review soal {contributorResult.data.nama ?? 'Contributor'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{contributorResult.data.email}</p>
        </div>

        <p className="rounded-xl bg-blue-50 p-4 text-sm text-blue-900">
          {pendingTotal} soal pending dari contributor ini. Review setiap soal
          sebelum menyetujui atau menolaknya.
          {pendingTotal > questionsResult.data.length &&
            ` (menampilkan ${questionsResult.data.length} antrean terlama)`}
        </p>

        {!questionsResult.data.length ? (
          <div className="rounded-xl bg-white p-8 text-center text-slate-500">
            Tidak ada soal pending dari contributor ini.
          </div>
        ) : (
          questionsResult.data.map((question) => (
            <QuestionReviewCard
              key={question.id}
              question={question}
              contributorName={contributorName}
            />
          ))
        )}
    </div>
  );
}

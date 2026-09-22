import { notFound, redirect } from 'next/navigation';

import { createClient } from '@/lib/supabase/server';
import { QuestionReviewCard, type QuestionForReview } from '@/components/admin/QuestionReviewCard';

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
    // Kunci + pembahasan dicabut dari GRANT (issue #50) — dibaca via RPC
    // security definer khusus superuser, bentuknya sama seperti sebelumnya.
    supabase.rpc('get_contributor_review', { p_contributor_id: contributorId }),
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
  const pendingQuestions = (questionsResult.data ?? []) as QuestionForReview[];
  const pendingTotal = pendingCountResult.count ?? pendingQuestions.length;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="mt-3 text-[28px] font-bold leading-tight text-ink">
            Review soal {contributorResult.data.nama ?? 'Contributor'}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">{contributorResult.data.email}</p>
        </div>

        <p className="rounded-xl bg-accent/10 p-4 text-sm text-ink">
          {pendingTotal} soal pending dari contributor ini. Review setiap soal
          sebelum menyetujui atau menolaknya.
          {pendingTotal > pendingQuestions.length &&
            ` (menampilkan ${pendingQuestions.length} antrean terlama)`}
        </p>

        {!pendingQuestions.length ? (
          <div className="rounded-xl bg-white p-8 text-center text-ink-muted">
            Tidak ada soal pending dari contributor ini.
          </div>
        ) : (
          pendingQuestions.map((question) => (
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

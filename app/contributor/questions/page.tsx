import { redirect } from 'next/navigation';

import ContributorQuestionSubmitList from '@/components/ContributorQuestionSubmitList';
import { createClient } from '@/lib/supabase/server';

type ContributorQuestionsPageProps = {
  searchParams: Promise<{ saved?: string; submitted?: string }>;
};

export default async function ContributorQuestionsPage({ searchParams }: ContributorQuestionsPageProps) {
  const { saved, submitted } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: approvedApplication } = await supabase
    .from('contributor_applications')
    .select('id')
    .eq('user_id', user.id)
    .eq('status', 'approved')
    .maybeSingle();

  if (!approvedApplication) {
    redirect('/contributor/apply');
  }

  const { data: questions, error } = await supabase
    .from('questions')
    .select('id, pertanyaan, subcategory, status, submitted_at, rejection_reason, categories(code, name)')
    .eq('contributor_id', user.id)
    .order('updated_at', { ascending: false })
    .range(0, 199);

  if (error) {
    throw new Error(`Gagal memuat soal: ${error.message}`);
  }

  const questionList = questions ?? [];
  const draftCount = questionList.filter((q) => q.status === 'draft').length;
  const pendingCount = questionList.filter((q) => q.status === 'pending_review').length;

  return (
    <main className="bg-canvas px-6 py-10">
      <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-8">
        <p className="text-sm text-ink-muted">
          {questionList.length} soal, {draftCount} draft, {pendingCount} menunggu review        </p>
        <h1 className="mt-2 text-[40px] font-bold leading-tight text-ink">Soal saya</h1>
        <p className="mt-2 max-w-[60ch] text-base text-ink-muted">
          Tambah soal sebagai draft, pilih yang siap, lalu ajukan untuk direview superuser.
        </p>

        {saved === '1' && (
          <p className="mt-6 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
            Soal tersimpan sebagai draft. Centang soal di bawah lalu klik “Ajukan untuk review”.
          </p>
        )}
        {submitted === '1' && (
          <p className="mt-6 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
            Soal berhasil diajukan dan menunggu review superuser.
          </p>
        )}

        <div className="mt-6">
          <ContributorQuestionSubmitList questions={questionList} />
        </div>
      </div>
    </main>
  );
}

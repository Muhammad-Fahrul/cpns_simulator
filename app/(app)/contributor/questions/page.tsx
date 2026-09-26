import { redirect } from 'next/navigation';

import ContributorQuestionSubmitList from '@/components/ContributorQuestionSubmitList';
import FilterSelect from '@/components/FilterSelect';
import { createClient } from '@/lib/supabase/server';

const STATUS_OPTIONS = [
  { value: '', label: 'Semua status' },
  { value: 'draft', label: 'Draft' },
  { value: 'pending_review', label: 'Menunggu review' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

const VALID_STATUSES = ['draft', 'pending_review', 'approved', 'rejected'] as const;

type ContributorQuestionsPageProps = {
  searchParams: Promise<{ saved?: string; submitted?: string; status?: string }>;
};

export default async function ContributorQuestionsPage({ searchParams }: ContributorQuestionsPageProps) {
  const { saved, submitted, status } = await searchParams;
  const statusFilter = VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])
    ? (status as string)
    : '';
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

  let questionsQuery = supabase
    .from('questions')
    .select('id, pertanyaan, subcategory, status, submitted_at, rejection_reason, categories(code, name)')
    .eq('contributor_id', user.id)
    .order('updated_at', { ascending: false })
    .range(0, 199);

  if (statusFilter) {
    questionsQuery = questionsQuery.eq('status', statusFilter);
  }

  const { data: questions, error } = await questionsQuery;

  if (error) {
    throw new Error(`Gagal memuat soal: ${error.message}`);
  }

  const questionList = questions ?? [];
  const draftCount = questionList.filter((q) => q.status === 'draft').length;
  const pendingCount = questionList.filter((q) => q.status === 'pending_review').length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-ink-muted">
          {questionList.length} soal, {draftCount} draft, {pendingCount} menunggu review        </p>
        <h1 className="mt-2 text-[18px] font-bold leading-tight text-ink">Soal saya</h1>
        <p className="mt-2 max-w-[60ch] text-base text-ink-muted">
          Tambah soal sebagai draft, pilih yang siap, lalu ajukan untuk direview superuser.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <FilterSelect name="status" label="Status" value={statusFilter} options={STATUS_OPTIONS} />
        </div>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-5">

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
    </div>
  );
}

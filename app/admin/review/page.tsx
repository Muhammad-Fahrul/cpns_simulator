import {
  approveContributorApplication,
  rejectContributorApplication,
} from '@/app/actions';
import { ApproveForm, RejectForm } from '@/components/admin/ApproveRejectButtons';
import { QuestionReviewCard } from '@/components/admin/QuestionReviewCard';
import { createClient } from '@/lib/supabase/server';

export default async function AdminReviewPage() {
  const supabase = await createClient();

  const [
    profilesResult,
    applicationsResult,
    applicationsPendingCountResult,
    questionsResult,
    questionsPendingCountResult,
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, nama, email, created_at')
      .order('created_at', { ascending: false })
      .range(0, 999),
    supabase
      .from('contributor_applications')
      .select(
        'id, user_id, nama_lengkap, kategori_diminati, sumber_tahu_app, alasan, applied_at',
      )
      .eq('status', 'pending')
      .order('applied_at', { ascending: true })
      .range(0, 99),
    supabase
      .from('contributor_applications')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),
    supabase
      .from('questions')
      .select(
        'id, pertanyaan, subcategory, konteks, pembahasan, image_url, image_alt_text, contributor_id, submitted_at, status, categories(code, name), question_options(id, label, teks, is_kunci_jawaban, indikator_kualitas, skor, urutan), question_images(id, image_url, label, urutan)',
      )
      .eq('status', 'pending_review')
      .order('submitted_at', { ascending: true })
      .range(0, 99),
    supabase
      .from('questions')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending_review'),
  ]);

  const firstError = [
    profilesResult.error,
    applicationsResult.error,
    applicationsPendingCountResult.error,
    questionsResult.error,
    questionsPendingCountResult.error,
  ].find(Boolean);

  if (firstError) {
    throw new Error(`Gagal memuat antrean review: ${firstError.message}`);
  }

  const profiles = profilesResult.data ?? [];
  const applications = applicationsResult.data ?? [];
  const pendingQuestions = questionsResult.data ?? [];
  const pendingApplicationsTotal = applicationsPendingCountResult.count ?? applications.length;
  const pendingQuestionsTotal = questionsPendingCountResult.count ?? pendingQuestions.length;
  const profileById = new Map(profiles.map((item) => [item.id, item]));

  return (
    <div className="space-y-6">
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-[28px] font-bold leading-tight text-ink">Aplikasi contributor pending</h2>
          <div className="mt-5 space-y-4">
            {applications.map((application) => (
              <div key={application.id} className="rounded-lg border p-4">
                <p className="font-semibold">{application.nama_lengkap}</p>
                <p className="text-sm text-slate-600">{application.kategori_diminati.join(', ')}, {application.sumber_tahu_app}</p>
                <p className="mt-2 text-sm text-slate-700">{application.alasan}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <ApproveForm
                    action={approveContributorApplication}
                    entityField="applicationId"
                    entityValue={application.id}
                  />
                  <RejectForm
                    action={rejectContributorApplication}
                    entityField="applicationId"
                    entityValue={application.id}
                  />
                </div>
              </div>
            ))}
            {!applications.length && <p className="text-sm text-ink-muted">Tidak ada antrian.</p>}
            {pendingApplicationsTotal > applications.length && (
              <p className="text-sm text-ink-muted">
                Menampilkan {applications.length} antrean terlama dari {pendingApplicationsTotal}.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-[28px] font-bold leading-tight text-ink">Soal pending review</h2>
          <div className="mt-5 space-y-4">
            {pendingQuestions.map((question) => (
              <QuestionReviewCard
                key={question.id}
                question={question}
                contributorName={
                  profileById.get(question.contributor_id ?? '')?.nama ?? 'Contributor'
                }
              />
            ))}
            {!pendingQuestions.length && <p className="text-sm text-ink-muted">Tidak ada antrian.</p>}
            {pendingQuestionsTotal > pendingQuestions.length && (
              <p className="text-sm text-ink-muted">
                Menampilkan {pendingQuestions.length} antrean terlama dari {pendingQuestionsTotal}.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

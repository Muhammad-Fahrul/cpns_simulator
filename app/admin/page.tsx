import Link from 'next/link';
import { redirect } from 'next/navigation';

import {
  approveContributorApplication,
  rejectContributorApplication,
} from '@/app/actions';
import { ApproveForm, RejectForm } from '@/components/admin/ApproveRejectButtons';
import { buttonClasses } from '@/components/ui/Button';
import { createClient } from '@/lib/supabase/server';
import { bucketByWeek } from '@/lib/week-utils';
import { ContributorCluster } from '@/components/admin/ContributorCluster';
import { QuestionReviewCard } from '@/components/admin/QuestionReviewCard';
import { StatCard } from '@/components/admin/StatCard';
import {
  StatIconAttempts,
  StatIconInbox,
  StatIconQuestions,
  StatIconUsers,
} from '@/components/admin/StatIcons';
import { WeekBarChart } from '@/components/admin/WeekBarChart';

export default async function AdminPage() {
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

  // Chart mingguan hanya menampilkan 5 bucket terakhir, jadi cukup ambil
  // submitted_at ~6 minggu terakhir dengan batas eksplisit.
  const chartCutoff = new Date();
  chartCutoff.setDate(chartCutoff.getDate() - 42);

  const [
    profilesResult,
    applicationsResult,
    applicationsPendingCountResult,
    questionsResult,
    questionsPendingCountResult,
    recentQuestionsResult,
    clusterBaseResult,
    questionAttemptsResult,
    profilesCountResult,
    attemptsCountResult,
    approvedApplicationsCountResult,
    rejectedApplicationsCountResult,
    approvedQuestionsResult,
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
    supabase
      .from('questions')
      .select('submitted_at')
      .gte('submitted_at', chartCutoff.toISOString())
      .order('submitted_at', { ascending: false })
      .range(0, 999),
    supabase.from('questions').select('contributor_id, status').range(0, 999),
    supabase
      .from('questions')
      .select('id, pertanyaan, categories(code), attempt_answers(count)')
      .range(0, 999),
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('attempts').select('id', { count: 'exact', head: true }),
    supabase
      .from('contributor_applications')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'approved'),
    supabase
      .from('contributor_applications')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'rejected'),
    supabase
      .from('questions')
      .select('contributor_id')
      .eq('status', 'approved')
      .not('contributor_id', 'is', null)
      .range(0, 999),
  ]);

  const firstError = [
    profilesResult.error,
    applicationsResult.error,
    applicationsPendingCountResult.error,
    questionsResult.error,
    questionsPendingCountResult.error,
    recentQuestionsResult.error,
    clusterBaseResult.error,
    questionAttemptsResult.error,
    profilesCountResult.error,
    attemptsCountResult.error,
    approvedApplicationsCountResult.error,
    rejectedApplicationsCountResult.error,
    approvedQuestionsResult.error,
  ].find(Boolean);

  if (firstError) {
    throw new Error(`Gagal memuat dashboard admin: ${firstError.message}`);
  }

  const profiles = profilesResult.data ?? [];
  const applications = applicationsResult.data ?? [];
  const pendingQuestions = questionsResult.data ?? [];
  const pendingApplicationsTotal = applicationsPendingCountResult.count ?? applications.length;
  const pendingQuestionsTotal = questionsPendingCountResult.count ?? pendingQuestions.length;
  const profileById = new Map(profiles.map((item) => [item.id, item]));
  const questionClusters = new Map<string, { status: string | null }[]>();
  (clusterBaseResult.data ?? []).forEach((question) => {
    const key = question.contributor_id ?? 'unassigned';
    const cluster = questionClusters.get(key) ?? [];
    cluster.push({ status: question.status });
    questionClusters.set(key, cluster);
  });

  const totalUsers = profilesCountResult.count ?? profiles.length;
  const totalAttempts = attemptsCountResult.count ?? 0;

  const applicationBuckets = bucketByWeek(
    applications.map((item) => item.applied_at),
    { limit: 5 },
  );
  const questionBuckets = bucketByWeek(
    (recentQuestionsResult.data ?? []).map((item) => item.submitted_at),
    { limit: 5 },
  );
  const approvedApplications = approvedApplicationsCountResult.count ?? 0;
  const rejectedApplications = rejectedApplicationsCountResult.count ?? 0;
  const decidedApplications = approvedApplications + rejectedApplications;
  const approvalRate = decidedApplications
    ? Math.round((approvedApplications / decidedApplications) * 100)
    : 0;

  const approvedQuestionCounts = new Map<string, number>();
  (approvedQuestionsResult.data ?? []).forEach((question) => {
    if (question.contributor_id) {
      approvedQuestionCounts.set(
        question.contributor_id,
        (approvedQuestionCounts.get(question.contributor_id) ?? 0) + 1,
      );
    }
  });
  const contributorRanking = [...approvedQuestionCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const questionAttemptRanking = (questionAttemptsResult.data ?? [])
    .map((question) => {
      const category = Array.isArray(question.categories)
        ? question.categories[0]
        : question.categories;
      const count = Array.isArray(question.attempt_answers)
        ? (question.attempt_answers[0]?.count ?? 0)
        : 0;
      return {
        id: question.id,
        pertanyaan: question.pertanyaan,
        categoryCode: category?.code ?? null,
        count,
      };
    })
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  const topAttemptCount = questionAttemptRanking[0]?.count ?? 0;

  // Fetch only the newest 3 questions per contributor cluster so the section
  // stays light; cluster totals still come from the full `allQuestions`.
  const clusterKeys = [...questionClusters.keys()].sort((firstId, secondId) => {
    const firstName =
      profileById.get(firstId)?.nama ?? (firstId === 'unassigned' ? 'Soal umum' : firstId);
    const secondName =
      profileById.get(secondId)?.nama ??
      (secondId === 'unassigned' ? 'Soal umum' : secondId);
    return firstName.localeCompare(secondName, 'id');
  });
  const clusterRowsResults = await Promise.all(
    clusterKeys.map((contributorId) => {
      const base = supabase
        .from('questions')
        .select('id, pertanyaan, status, categories(code, name)')
        .order('submitted_at', { ascending: false })
        .range(0, 2);
      return contributorId === 'unassigned'
        ? base.is('contributor_id', null)
        : base.eq('contributor_id', contributorId);
    }),
  );
  const clusterRowsError = clusterRowsResults.find((result) => result.error)?.error;
  if (clusterRowsError) {
    throw new Error(`Gagal memuat cluster soal: ${clusterRowsError.message}`);
  }
  const clusterRowsById = new Map(
    clusterKeys.map((contributorId, index) => [contributorId, clusterRowsResults[index].data ?? []]),
  );

  return (
    <div className="space-y-6">
        <section id="overview" className="grid scroll-mt-24 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total user" value={totalUsers} icon={<StatIconUsers />} />
          <StatCard
            title="Total attempt"
            value={totalAttempts}
            icon={<StatIconAttempts />}
          />
          <StatCard
            title="Aplikasi pending"
            value={pendingApplicationsTotal}
            description="Perlu keputusan approve / reject"
            icon={<StatIconInbox />}
            href="/admin#review"
          />
          <StatCard
            title="Soal pending"
            value={pendingQuestionsTotal}
            description="Menunggu review soal"
            icon={<StatIconQuestions />}
            href="/admin#review"
          />
        </section>

        <section className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-[28px] font-bold leading-tight text-ink">Approval rate</h2>
            <p className="mt-3 text-[40px] font-bold leading-none text-ink">{approvalRate}%</p>
            <p className="mt-2 text-sm text-ink-muted">
              {approvedApplications} approved, {rejectedApplications} rejected
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-[28px] font-bold leading-tight text-ink">Aplikasi per minggu</h2>
            <div className="mt-4">
              <WeekBarChart data={applicationBuckets} />
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-[28px] font-bold leading-tight text-ink">Submit soal per minggu</h2>
            <div className="mt-4">
              <WeekBarChart data={questionBuckets} />
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[28px] font-bold leading-tight text-ink">Monitoring user</h2>
              <p className="mt-2 text-sm text-ink-muted">
                {totalUsers} user terdaftar, kelola lewat halaman khusus.
              </p>
            </div>
            <Link
              href="/admin/users"
              className={buttonClasses('primary', 'md')}
            >
              Buka monitoring user →
            </Link>
          </div>
        </section>

        <section id="review" className="grid scroll-mt-24 gap-6 lg:grid-cols-2">
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="text-[28px] font-bold leading-tight text-ink">Aplikasi contributor pending</h2>
            <div className="mt-5 space-y-4">
              {applications.map((application) => (
                <div key={application.id} className="rounded-lg border p-4">
                  <p className="font-semibold">{application.nama_lengkap}</p>
                  <p className="text-sm text-slate-600">{application.kategori_diminati.join(', ')} · {application.sumber_tahu_app}</p>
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
              {!applications.length && <p className="text-sm text-slate-500">Tidak ada antrian.</p>}
              {pendingApplicationsTotal > applications.length && (
                <p className="text-sm text-slate-500">
                  Menampilkan {applications.length} antrean terlama dari {pendingApplicationsTotal}.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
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
              {!pendingQuestions.length && <p className="text-sm text-slate-500">Tidak ada antrian.</p>}
              {pendingQuestionsTotal > pendingQuestions.length && (
                <p className="text-sm text-slate-500">
                  Menampilkan {pendingQuestions.length} antrean terlama dari {pendingQuestionsTotal}.
                </p>
              )}
            </div>
          </div>
        </section>

        <section id="kontributor" className="scroll-mt-24 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="text-[28px] font-bold leading-tight text-ink">Soal berdasarkan pembuat</h2>
          <p className="mt-1 text-sm text-slate-500">
            Seluruh soal dikelompokkan berdasarkan contributor dan status review.
          </p>
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            {clusterKeys.map((contributorId) => {
              const questions = questionClusters.get(contributorId) ?? [];
              const contributorName =
                profileById.get(contributorId)?.nama ??
                (contributorId === 'unassigned' ? 'Soal umum' : 'Contributor tidak ditemukan');
              const statusCounts = questions.reduce<Record<string, number>>((counts, question) => {
                const key = question.status ?? 'unknown';
                counts[key] = (counts[key] ?? 0) + 1;
                return counts;
              }, {});

              return (
                <ContributorCluster
                  key={contributorId}
                  contributorId={contributorId === 'unassigned' ? null : contributorId}
                  contributorName={contributorName}
                  total={questions.length}
                  statusCounts={statusCounts}
                  rows={clusterRowsById.get(contributorId) ?? []}
                />
              );
            })}
          </div>
          {!questionClusters.size && <p className="mt-5 text-sm text-slate-500">Belum ada soal.</p>}
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="text-[28px] font-bold leading-tight text-ink">Kontributor paling aktif</h2>
            <div className="mt-4 space-y-2">
              {contributorRanking.map(([id, count], index) => (
                <p key={id} className="flex justify-between text-sm"><span>#{index + 1} {profileById.get(id)?.nama ?? id}</span><strong>{count} soal approved</strong></p>
              ))}
              {!contributorRanking.length && <p className="text-sm text-slate-500">Belum ada data.</p>}
            </div>
          </div>
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="text-[28px] font-bold leading-tight text-ink">Attempt per soal</h2>
            <p className="mt-1 text-sm text-slate-500">Ranking berdasarkan jawaban yang tersimpan.</p>
            <div className="mt-4 space-y-3">
              {questionAttemptRanking.map((entry) => (
                <div key={entry.id}>
                  <p className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 flex-1 truncate font-medium text-slate-800">
                      {entry.pertanyaan}
                    </span>
                    <strong className="shrink-0 text-slate-900">{entry.count}</strong>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">{entry.categoryCode ?? 'Kategori'}</p>
                  <div
                    className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
                    role="img"
                    aria-label={`${entry.count} attempt`}
                  >
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{
                        width: `${topAttemptCount ? Math.round((entry.count / topAttemptCount) * 100) : 0}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
              {!questionAttemptRanking.length && <p className="text-sm text-slate-500">Belum ada data.</p>}
            </div>
          </div>
        </section>
    </div>
  );
}

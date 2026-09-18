import Link from 'next/link';
import { redirect } from 'next/navigation';

import {
  approveContributorApplication,
  rejectContributorApplication,
} from '@/app/actions';
import { createClient } from '@/lib/supabase/server';
import { bucketByWeek } from '@/lib/week-utils';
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

  const [
    profilesResult,
    applicationsResult,
    questionsResult,
    allQuestionsResult,
    answersResult,
    profilesCountResult,
    attemptsCountResult,
    applicationStatusesResult,
  ] = await Promise.all([
    supabase.from('profiles').select('id, nama, email, created_at').order('created_at', {
      ascending: false,
    }),
    supabase
      .from('contributor_applications')
      .select(
        'id, user_id, nama_lengkap, kategori_diminati, sumber_tahu_app, alasan, applied_at',
      )
      .eq('status', 'pending')
      .order('applied_at', { ascending: true }),
    supabase
      .from('questions')
      .select(
        'id, pertanyaan, subcategory, konteks, pembahasan, image_url, image_alt_text, contributor_id, submitted_at, status, categories(code, name), question_options(id, label, teks, is_kunci_jawaban, indikator_kualitas, skor, urutan), question_images(id, image_url, label, urutan)',
      )
      .eq('status', 'pending_review')
      .order('submitted_at', { ascending: true }),
    supabase
      .from('questions')
      .select('id, pertanyaan, contributor_id, submitted_at, status, categories(code, name)')
      .order('submitted_at', { ascending: false }),
    supabase.from('attempt_answers').select('question_id, answered_at'),
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('attempts').select('id', { count: 'exact', head: true }),
    supabase.from('contributor_applications').select('status'),
  ]);

  const firstError = [
    profilesResult.error,
    applicationsResult.error,
    questionsResult.error,
    allQuestionsResult.error,
    answersResult.error,
    profilesCountResult.error,
    attemptsCountResult.error,
    applicationStatusesResult.error,
  ].find(Boolean);

  if (firstError) {
    throw new Error(`Gagal memuat dashboard admin: ${firstError.message}`);
  }

  const profiles = profilesResult.data ?? [];
  const applications = applicationsResult.data ?? [];
  const pendingQuestions = questionsResult.data ?? [];
  const allQuestions = allQuestionsResult.data ?? [];
  const answers = answersResult.data ?? [];
  const profileById = new Map(profiles.map((item) => [item.id, item]));
  const questionClusters = new Map<string, typeof allQuestions>();
  allQuestions.forEach((question) => {
    const cluster = questionClusters.get(question.contributor_id ?? 'unassigned') ?? [];
    cluster.push(question);
    questionClusters.set(question.contributor_id ?? 'unassigned', cluster);
  });

  const totalUsers = profilesCountResult.count ?? profiles.length;
  const totalAttempts = attemptsCountResult.count ?? 0;

  const applicationBuckets = bucketByWeek(
    applications.map((item) => item.applied_at),
    { limit: 5 },
  );
  const questionBuckets = bucketByWeek(
    allQuestions.map((item) => item.submitted_at),
    { limit: 5 },
  );
  const applicationStatuses = applicationStatusesResult.data ?? [];
  const approvedApplications = applicationStatuses.filter(
    (item) => item.status === 'approved',
  ).length;
  const rejectedApplications = applicationStatuses.filter(
    (item) => item.status === 'rejected',
  ).length;
  const decidedApplications = approvedApplications + rejectedApplications;
  const approvalRate = decidedApplications
    ? Math.round((approvedApplications / decidedApplications) * 100)
    : 0;

  const approvedQuestionCounts = new Map<string, number>();
  const approvedQuestionsResult = await supabase
    .from('questions')
    .select('contributor_id')
    .eq('status', 'approved')
    .not('contributor_id', 'is', null);
  if (approvedQuestionsResult.error) {
    throw new Error(`Gagal memuat ranking contributor: ${approvedQuestionsResult.error.message}`);
  }
  approvedQuestionsResult.data.forEach((question) => {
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

  const questionAttemptCounts = new Map<string, number>();
  answers.forEach((answer) => {
    questionAttemptCounts.set(
      answer.question_id,
      (questionAttemptCounts.get(answer.question_id) ?? 0) + 1,
    );
  });

  return (
    <div className="space-y-8">
        <section id="overview" className="grid scroll-mt-24 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total user" value={totalUsers} icon={<StatIconUsers />} tone="neutral" />
          <StatCard
            title="Total attempt"
            value={totalAttempts}
            icon={<StatIconAttempts />}
            tone="info"
          />
          <StatCard
            title="Aplikasi pending"
            value={applications.length}
            description="Perlu keputusan approve / reject"
            icon={<StatIconInbox />}
            tone="warning"
            href="/admin#review"
          />
          <StatCard
            title="Soal pending"
            value={pendingQuestions.length}
            description="Menunggu review soal"
            icon={<StatIconQuestions />}
            tone="warning"
            href="/admin#review"
          />
        </section>

        <section className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="font-bold text-slate-900">Approval rate</h2>
            <p className="mt-4 text-4xl font-bold text-blue-600">{approvalRate}%</p>
            <p className="mt-2 text-sm text-slate-600">
              {approvedApplications} approved · {rejectedApplications} rejected
            </p>
          </div>
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="font-bold text-slate-900">Aplikasi per minggu</h2>
            <div className="mt-4">
              <WeekBarChart data={applicationBuckets} />
            </div>
          </div>
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="font-bold text-slate-900">Submit soal per minggu</h2>
            <div className="mt-4">
              <WeekBarChart data={questionBuckets} />
            </div>
          </div>
        </section>

        <section className="rounded-xl bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Monitoring user</h2>
              <p className="mt-1 text-sm text-slate-500">
                {totalUsers} user terdaftar · kelola lewat halaman khusus.
              </p>
            </div>
            <Link
              href="/admin/users"
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700"
            >
              Buka monitoring user →
            </Link>
          </div>
        </section>

        <section id="review" className="grid scroll-mt-24 gap-6 lg:grid-cols-2">
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">Aplikasi contributor pending</h2>
            <div className="mt-5 space-y-4">
              {applications.map((application) => (
                <div key={application.id} className="rounded-lg border p-4">
                  <p className="font-semibold">{application.nama_lengkap}</p>
                  <p className="text-sm text-slate-600">{application.kategori_diminati.join(', ')} · {application.sumber_tahu_app}</p>
                  <p className="mt-2 text-sm text-slate-700">{application.alasan}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <form action={approveContributorApplication}>
                      <input type="hidden" name="applicationId" value={application.id} />
                      <button className="rounded-lg bg-emerald-600 px-3 py-2 text-sm text-white" type="submit">Approve</button>
                    </form>
                    <form action={rejectContributorApplication} className="flex flex-1 gap-2">
                      <input type="hidden" name="applicationId" value={application.id} />
                      <input required name="rejectionReason" placeholder="Alasan reject" className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm" />
                      <button className="rounded-lg bg-red-600 px-3 py-2 text-sm text-white" type="submit">Reject</button>
                    </form>
                  </div>
                </div>
              ))}
              {!applications.length && <p className="text-sm text-slate-500">Tidak ada antrian.</p>}
            </div>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">Soal pending review</h2>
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
            </div>
          </div>
        </section>

        <section id="kontributor" className="scroll-mt-24 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold text-slate-900">Soal berdasarkan pembuat</h2>
          <p className="mt-1 text-sm text-slate-500">
            Seluruh soal dikelompokkan berdasarkan contributor dan status review.
          </p>
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            {[...questionClusters.entries()]
              .sort(([firstId], [secondId]) => {
                const firstName = profileById.get(firstId)?.nama ?? (firstId === 'unassigned' ? 'Soal umum' : firstId);
                const secondName = profileById.get(secondId)?.nama ?? (secondId === 'unassigned' ? 'Soal umum' : secondId);
                return firstName.localeCompare(secondName, 'id');
              })
              .map(([contributorId, questions]) => {
                const contributorName =
                  profileById.get(contributorId)?.nama ??
                  (contributorId === 'unassigned' ? 'Soal umum' : 'Contributor tidak ditemukan');
                const statusCounts = questions.reduce<Record<string, number>>((counts, question) => {
                  counts[question.status] = (counts[question.status] ?? 0) + 1;
                  return counts;
                }, {});

                return (
                  <div key={contributorId} className="rounded-lg border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-slate-900">{contributorName}</h3>
                        <p className="text-sm text-slate-500">{questions.length} soal</p>
                      </div>
                      <div className="flex flex-wrap justify-end gap-1 text-xs">
                        {Object.entries(statusCounts).map(([status, count]) => (
                          <span key={status} className="rounded-full bg-slate-100 px-2 py-1 text-slate-600">
                            {status}: {count}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="mt-3 space-y-2">
                      {questions.map((question) => {
                        const category = Array.isArray(question.categories)
                          ? question.categories[0]
                          : question.categories;
                        return (
                          <div key={question.id} className="rounded-md bg-slate-50 p-3 text-sm">
                            <p className="font-medium text-slate-800">{question.pertanyaan}</p>
                            <p className="mt-1 text-xs text-slate-500">
                              {category?.code ?? 'Kategori'} · {question.status}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
          </div>
          {!questionClusters.size && <p className="mt-5 text-sm text-slate-500">Belum ada soal.</p>}
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">Kontributor paling aktif</h2>
            <div className="mt-4 space-y-2">
              {contributorRanking.map(([id, count], index) => (
                <p key={id} className="flex justify-between text-sm"><span>#{index + 1} {profileById.get(id)?.nama ?? id}</span><strong>{count} soal approved</strong></p>
              ))}
              {!contributorRanking.length && <p className="text-sm text-slate-500">Belum ada data.</p>}
            </div>
          </div>
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">Attempt per soal</h2>
            <p className="mt-1 text-sm text-slate-500">Ranking berdasarkan jawaban yang tersimpan.</p>
            <div className="mt-4 space-y-2">
              {[...questionAttemptCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, count]) => (
                <p key={id} className="flex justify-between text-sm"><span className="truncate pr-4">{id}</span><strong>{count}</strong></p>
              ))}
              {!questionAttemptCounts.size && <p className="text-sm text-slate-500">Belum ada data.</p>}
            </div>
          </div>
        </section>
    </div>
  );
}

import Link from 'next/link';
import { redirect } from 'next/navigation';

import {
  approveContributorApplication,
  approveQuestion,
  logout,
  rejectContributorApplication,
  rejectQuestion,
} from '@/app/actions';
import { createClient } from '@/lib/supabase/server';

function weekLabel(value: string) {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
  }).format(new Date(value));
}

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
    attemptsResult,
    applicationsResult,
    questionsResult,
    allQuestionsResult,
    answersResult,
  ] = await Promise.all([
    supabase.from('profiles').select('id, nama, email, created_at').order('created_at', {
      ascending: false,
    }),
    supabase
      .from('attempts')
      .select('id, user_id, category_id, score, created_at, categories(code, name)')
      .order('created_at', { ascending: false }),
    supabase
      .from('contributor_applications')
      .select(
        'id, user_id, nama_lengkap, kategori_diminati, sumber_tahu_app, alasan, applied_at',
      )
      .eq('status', 'pending')
      .order('applied_at', { ascending: true }),
    supabase
      .from('questions')
      .select('id, pertanyaan, contributor_id, submitted_at, status, categories(code, name)')
      .eq('status', 'pending_review')
      .order('submitted_at', { ascending: true }),
    supabase
      .from('questions')
      .select('id, pertanyaan, contributor_id, submitted_at, status, categories(code, name)')
      .order('submitted_at', { ascending: false }),
    supabase.from('attempt_answers').select('question_id, answered_at'),
  ]);

  const firstError = [
    profilesResult.error,
    attemptsResult.error,
    applicationsResult.error,
    questionsResult.error,
    allQuestionsResult.error,
    answersResult.error,
  ].find(Boolean);

  if (firstError) {
    throw new Error(`Gagal memuat dashboard admin: ${firstError.message}`);
  }

  const profiles = profilesResult.data ?? [];
  const attempts = attemptsResult.data ?? [];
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

  const attemptsByUser = new Map<string, typeof attempts>();
  attempts.forEach((attempt) => {
    const userAttempts = attemptsByUser.get(attempt.user_id) ?? [];
    userAttempts.push(attempt);
    attemptsByUser.set(attempt.user_id, userAttempts);
  });

  const userRows = profiles.map((item) => {
    const userAttempts = attemptsByUser.get(item.id) ?? [];
    const categoryCounts = new Map<string, number>();
    userAttempts.forEach((attempt) => {
      const category = Array.isArray(attempt.categories)
        ? attempt.categories[0]
        : attempt.categories;
      if (category?.code) {
        categoryCounts.set(category.code, (categoryCounts.get(category.code) ?? 0) + 1);
      }
    });
    const topCategory = [...categoryCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];

    return {
      ...item,
      attempts: userAttempts.length,
      averageScore: userAttempts.length
        ? userAttempts.reduce((sum, attempt) => sum + Number(attempt.score), 0) /
          userAttempts.length
        : 0,
      topCategory: topCategory ?? '-',
      latestActivity: userAttempts[0]?.created_at ?? null,
    };
  });

  const applicationCounts = applications.reduce<Record<string, number>>((counts, item) => {
    const label = weekLabel(item.applied_at);
    counts[label] = (counts[label] ?? 0) + 1;
    return counts;
  }, {});
  const questionCounts = allQuestions.reduce<Record<string, number>>((counts, item) => {
    if (!item.submitted_at) {
      return counts;
    }
    const label = weekLabel(item.submitted_at);
    counts[label] = (counts[label] ?? 0) + 1;
    return counts;
  }, {});
  const allApplicationsResult = await supabase
    .from('contributor_applications')
    .select('status');
  if (allApplicationsResult.error) {
    throw new Error(`Gagal memuat approval rate: ${allApplicationsResult.error.message}`);
  }
  const approvedApplications = allApplicationsResult.data.filter(
    (item) => item.status === 'approved',
  ).length;
  const rejectedApplications = allApplicationsResult.data.filter(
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
    <main className="min-h-screen bg-slate-100 px-6 py-10">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="flex flex-col justify-between gap-4 rounded-2xl bg-slate-900 p-8 text-white sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-blue-300">
              CPNS Simulator
            </p>
            <h1 className="mt-2 text-3xl font-bold">Admin monitoring</h1>
            <p className="mt-2 text-slate-300">Dashboard superuser dan antrian review.</p>
          </div>
          <div className="flex gap-3">
            <Link href="/" className="rounded-lg border border-slate-600 px-4 py-2 text-sm">
              Beranda
            </Link>
            <form action={logout}>
              <button type="submit" className="rounded-lg bg-white px-4 py-2 text-sm text-slate-900">
                Logout
              </button>
            </form>
          </div>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Total user', profiles.length],
            ['Total attempt', attempts.length],
            ['Aplikasi pending', applications.length],
            ['Soal pending', pendingQuestions.length],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">{label}</p>
              <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
            </div>
          ))}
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
            <div className="mt-4 space-y-2 text-sm">
              {Object.entries(applicationCounts).slice(-5).map(([label, count]) => (
                <p key={label} className="flex justify-between"><span>{label}</span><strong>{count}</strong></p>
              ))}
              {!Object.keys(applicationCounts).length && <p className="text-slate-500">Belum ada data.</p>}
            </div>
          </div>
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="font-bold text-slate-900">Submit soal per minggu</h2>
            <div className="mt-4 space-y-2 text-sm">
              {Object.entries(questionCounts).slice(-5).map(([label, count]) => (
                <p key={label} className="flex justify-between"><span>{label}</span><strong>{count}</strong></p>
              ))}
              {!Object.keys(questionCounts).length && <p className="text-slate-500">Belum ada data.</p>}
            </div>
          </div>
        </section>

        <section className="rounded-xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold text-slate-900">Monitoring user</h2>
          <p className="mt-1 text-sm text-slate-500">Aktivitas terbaru ditampilkan lebih dahulu.</p>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead><tr className="border-b text-slate-500"><th className="p-3">User</th><th className="p-3">Daftar</th><th className="p-3">Attempt</th><th className="p-3">Rata-rata</th><th className="p-3">Kategori favorit</th><th className="p-3">Aktivitas terakhir</th></tr></thead>
              <tbody>
                {userRows.map((item) => (
                  <tr key={item.id} className="border-b last:border-0">
                    <td className="p-3"><strong>{item.nama}</strong><br /><span className="text-slate-500">{item.email}</span></td>
                    <td className="p-3">{new Date(item.created_at).toLocaleDateString('id-ID')}</td>
                    <td className="p-3">{item.attempts}</td>
                    <td className="p-3">{item.averageScore.toFixed(2)}</td>
                    <td className="p-3">{item.topCategory}</td>
                    <td className="p-3">{item.latestActivity ? new Date(item.latestActivity).toLocaleString('id-ID') : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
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
              {pendingQuestions.map((question) => {
                const category = Array.isArray(question.categories) ? question.categories[0] : question.categories;
                return (
                  <div key={question.id} className="rounded-lg border p-4">
                    <p className="text-xs font-semibold uppercase text-blue-600">{category?.code ?? 'Kategori'}</p>
                    <p className="mt-1 font-medium">{question.pertanyaan}</p>
                    <p className="mt-2 text-xs text-slate-500">Contributor: {profileById.get(question.contributor_id ?? '')?.nama ?? '-'}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <form action={approveQuestion}><input type="hidden" name="questionId" value={question.id} /><button className="rounded-lg bg-emerald-600 px-3 py-2 text-sm text-white" type="submit">Approve</button></form>
                      <form action={rejectQuestion} className="flex flex-1 gap-2"><input type="hidden" name="questionId" value={question.id} /><input required name="rejectionReason" placeholder="Alasan reject" className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm" /><button className="rounded-lg bg-red-600 px-3 py-2 text-sm text-white" type="submit">Reject</button></form>
                    </div>
                  </div>
                );
              })}
              {!pendingQuestions.length && <p className="text-sm text-slate-500">Tidak ada antrian.</p>}
            </div>
          </div>
        </section>

        <section className="rounded-xl bg-white p-6 shadow-sm">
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
    </main>
  );
}

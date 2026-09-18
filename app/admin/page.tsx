import Link from 'next/link';
import { redirect } from 'next/navigation';

import { buttonClasses } from '@/components/ui/Button';
import { createClient } from '@/lib/supabase/server';
import { bucketByWeek } from '@/lib/week-utils';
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
    applicationsResult,
    applicationsPendingCountResult,
    questionsPendingCountResult,
    recentQuestionsResult,
    profilesCountResult,
    attemptsCountResult,
    approvedApplicationsCountResult,
    rejectedApplicationsCountResult,
  ] = await Promise.all([
    supabase
      .from('contributor_applications')
      .select('applied_at')
      .eq('status', 'pending')
      .order('applied_at', { ascending: true })
      .range(0, 99),
    supabase
      .from('contributor_applications')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),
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
  ]);

  const firstError = [
    applicationsResult.error,
    applicationsPendingCountResult.error,
    questionsPendingCountResult.error,
    recentQuestionsResult.error,
    profilesCountResult.error,
    attemptsCountResult.error,
    approvedApplicationsCountResult.error,
    rejectedApplicationsCountResult.error,
  ].find(Boolean);

  if (firstError) {
    throw new Error(`Gagal memuat dashboard admin: ${firstError.message}`);
  }

  const applications = applicationsResult.data ?? [];
  const pendingApplicationsTotal = applicationsPendingCountResult.count ?? applications.length;
  const pendingQuestionsTotal = questionsPendingCountResult.count ?? 0;

  const totalUsers = profilesCountResult.count ?? 0;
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
            href="/admin/review"
          />
          <StatCard
            title="Soal pending"
            value={pendingQuestionsTotal}
            description="Menunggu review soal"
            icon={<StatIconQuestions />}
            href="/admin/review"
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
    </div>
  );
}

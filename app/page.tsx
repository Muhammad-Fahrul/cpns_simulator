import Link from 'next/link';
import { redirect } from 'next/navigation';

import { logout } from '@/app/actions';
import NotificationBell from '@/components/NotificationBell';
import { StatCard } from '@/components/admin/StatCard';
import {
  StatIconAttempts,
  StatIconInbox,
  StatIconQuestions,
  StatIconUsers,
} from '@/components/admin/StatIcons';
import { createClient } from '@/lib/supabase/server';

function ShortcutCard({ href, title, description }: { href: string; title: string; description: string }) {
  return (
    <Link
      href={href}
      className="block rounded-xl border border-slate-200 bg-white p-5 transition hover:border-slate-300"
    >
      <p className="text-base font-bold text-ink">
        {title} <span aria-hidden>→</span>
      </p>
      <p className="mt-1 max-w-[60ch] text-sm text-ink-muted">{description}</p>
    </Link>
  );
}

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <main className="min-h-screen bg-canvas px-4 py-8 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-10 text-center">
          <h1 className="text-[40px] font-bold leading-tight text-ink">Latihan soal CPNS</h1>
          <p className="mx-auto mt-2 max-w-[60ch] text-base text-ink-muted">
            Login untuk mulai mengerjakan latihan TWK, TIU, dan TKP.
          </p>
          <a
            href="/login"
            className="mt-6 inline-block rounded-full bg-ink px-5 py-3 font-medium text-white"
          >
            Login with Google
          </a>
        </div>
      </main>
    );
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(`Gagal memuat profil pengguna: ${profileError.message}`);
  }

  if (profile?.role === 'superuser') {
    redirect('/admin');
  }

  const metadata = user?.user_metadata;
  const name = metadata?.full_name ?? metadata?.name ?? user?.email ?? 'Pengguna';

  const { data: approvedApplication } = await supabase
    .from('contributor_applications')
    .select('id')
    .eq('user_id', user.id)
    .eq('status', 'approved')
    .maybeSingle();

  const { data: attempts, error: attemptsError } = await supabase
    .from('attempts')
    .select('score')
    .eq('user_id', user.id)
    .order('completed_at', { ascending: false })
    .range(0, 499);

  if (attemptsError) {
    throw new Error(`Gagal memuat riwayat latihan: ${attemptsError.message}`);
  }

  const attemptList = attempts ?? [];
  const bestScore = attemptList.reduce<number | null>(
    (best, attempt) =>
      attempt.score == null ? best : best == null ? Number(attempt.score) : Math.max(best, Number(attempt.score)),
    null,
  );

  let contributorStats: { total: number; pending: number } | null = null;
  let availableClusters: number | null = null;

  if (approvedApplication) {
    const { count: totalCount, error: questionsError } = await supabase
      .from('questions')
      .select('id', { count: 'exact', head: true })
      .eq('contributor_id', user.id);
    const { count: pendingCount, error: pendingError } = await supabase
      .from('questions')
      .select('id', { count: 'exact', head: true })
      .eq('contributor_id', user.id)
      .eq('status', 'pending_review');

    if (questionsError || pendingError) {
      throw new Error(
        `Gagal memuat statistik kontributor: ${questionsError?.message ?? pendingError?.message}`,
      );
    }
    contributorStats = { total: totalCount ?? 0, pending: pendingCount ?? 0 };
  } else {
    const { count: clusterCount, error: clusterError } = await supabase
      .from('question_clusters')
      .select('owner_id', { count: 'exact', head: true })
      .not('owner_id', 'is', null)
      .neq('owner_id', user.id);

    if (clusterError) {
      throw new Error(`Gagal memuat cluster: ${clusterError.message}`);
    }
    availableClusters = clusterCount ?? 0;
  }

  return (
    <main className="min-h-screen bg-canvas px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[40px] font-bold leading-tight text-ink">Halo, {name}</h1>
            <p className="mt-1 max-w-[60ch] text-base text-ink-muted">
              {approvedApplication
                ? 'Ringkasan latihan dan kontribusi soal Anda.'
                : 'Ringkasan latihan Anda.'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <NotificationBell />
            <form action={logout}>
              <button
                type="submit"
                className="rounded-full border border-ink bg-white px-4 py-1.5 text-sm font-medium text-ink transition hover:bg-slate-100"
              >
                Logout
              </button>
            </form>
          </div>
        </div>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {approvedApplication && contributorStats ? (
            <>
              <StatCard
                title="Soal saya"
                value={contributorStats.total}
                description="Total soal kontribusi"
                icon={<StatIconQuestions />}
                href="/contributor"
              />
              <StatCard
                title="Menunggu review"
                value={contributorStats.pending}
                description="Sedang dinilai superuser"
                icon={<StatIconInbox />}
                href="/contributor/questions"
              />
            </>
          ) : (
            <>
              <StatCard
                title="Cluster tersedia"
                value={availableClusters ?? 0}
                description="Cluster soal user lain"
                icon={<StatIconUsers />}
                href="/clusters"
              />
              <StatCard
                title="Jadi kontributor"
                value="→"
                description="Susun soal latihan"
                icon={<StatIconQuestions />}
                href="/contributor/apply"
              />
            </>
          )}
          <StatCard
            title="Total attempt"
            value={attemptList.length}
            description="Latihan dikerjakan"
            icon={<StatIconAttempts />}
            href="/history"
          />
          <StatCard
            title="Skor terbaik"
            value={bestScore ?? '-'}
            description="Dari seluruh attempt"
            icon={<StatIconInbox />}
            href="/history"
          />
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {approvedApplication ? (
            <>
              <ShortcutCard
                href="/contributor"
                title="Ruang kontributor"
                description="Dashboard, soal, tambah, import, dan akses cluster."
              />
              <ShortcutCard
                href="/clusters"
                title="Mulai latihan"
                description="Pilih cluster soal TWK, TIU, atau TKP."
              />
              <ShortcutCard
                href="/history"
                title="Riwayat"
                description="Lihat hasil attempt sebelumnya."
              />
            </>
          ) : (
            <>
              <ShortcutCard
                href="/clusters"
                title="Mulai latihan"
                description="Pilih cluster soal TWK, TIU, atau TKP."
              />
              <ShortcutCard
                href="/history"
                title="Riwayat"
                description="Lihat hasil attempt sebelumnya."
              />
              <ShortcutCard
                href="/contributor/apply"
                title="Jadi kontributor"
                description="Daftar untuk menyusun soal latihan."
              />
            </>
          )}
        </section>
      </div>
    </main>
  );
}

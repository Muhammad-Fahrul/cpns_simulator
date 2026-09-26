import Link from 'next/link';
import { redirect } from 'next/navigation';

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
          <h1 className="text-[18px] font-bold leading-tight text-ink">Latihan soal CPNS</h1>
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
    .select('role, nama')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(`Gagal memuat profil pengguna: ${profileError.message}`);
  }

  if (profile?.role === 'superuser') {
    redirect('/admin');
  }

  const name = profile?.nama ?? user?.user_metadata?.full_name ?? user?.email ?? 'Pengguna';

  const { data: approvedApplication } = await supabase
    .from('contributor_applications')
    .select('id')
    .eq('user_id', user.id)
    .eq('status', 'approved')
    .maybeSingle();

  // Non-kontributor: hanya pengajuan, tanpa statistik.
  if (!approvedApplication) {
    const { data: latestApplication } = await supabase
      .from('contributor_applications')
      .select('status, rejection_reason')
      .eq('user_id', user.id)
      .order('applied_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-[18px] font-bold leading-tight text-ink">Halo, {name}</h1>
          <p className="mt-1 max-w-[60ch] text-base text-ink-muted">
            Latihan soal ada di menu Ujian. Untuk menyusun soal, daftar jadi kontributor.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          {latestApplication?.status === 'pending' ? (
            <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
              Pengajuan kontributor Anda sedang diproses. Silakan tunggu review superuser.
            </p>
          ) : (
            <>
              {latestApplication?.status === 'rejected' && (
                <p className="rounded-lg bg-red-50 p-4 text-sm text-red-800">
                  Pengajuan sebelumnya ditolak:{' '}
                  {latestApplication.rejection_reason ?? 'Tidak ada alasan.'}
                </p>
              )}
              <h2 className="text-[18px] font-bold leading-tight text-ink">Jadi kontributor</h2>
              <p className="mt-2 max-w-[60ch] text-base text-ink-muted">
                Susun soal latihan TWK, TIU, dan TKP untuk pengguna lain.
              </p>
              <Link
                href="/contributor/apply"
                className="mt-4 inline-block rounded-full bg-ink px-5 py-3 font-medium text-white"
              >
                {latestApplication?.status === 'rejected' ? 'Ajukan lagi →' : 'Daftar jadi kontributor →'}
              </Link>
            </>
          )}
        </div>
        <section className="grid gap-4 md:grid-cols-2">
          <ShortcutCard
            href="/ujian"
            title="Mulai ujian"
            description="Pilih kategori dan kerjakan latihan soal."
          />
          <ShortcutCard
            href="/history"
            title="Riwayat"
            description="Lihat hasil attempt sebelumnya."
          />
        </section>
      </div>
    );
  }

  // Kontributor: dashboard pindahan /contributor (stat soal + latihan).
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
      attempt.score == null
        ? best
        : best == null
          ? Number(attempt.score)
          : Math.max(best, Number(attempt.score)),
    null,
  );

  const { count: totalCount, error: totalError } = await supabase
    .from('questions')
    .select('id', { count: 'exact', head: true })
    .eq('contributor_id', user.id);
  const { count: pendingCount, error: pendingError } = await supabase
    .from('questions')
    .select('id', { count: 'exact', head: true })
    .eq('contributor_id', user.id)
    .eq('status', 'pending_review');

  if (totalError || pendingError) {
    throw new Error(
      `Gagal memuat statistik kontributor: ${totalError?.message ?? pendingError?.message}`,
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[18px] font-bold leading-tight text-ink">Halo, {name}</h1>
        <p className="mt-1 max-w-[60ch] text-base text-ink-muted">
          Ringkasan latihan dan kontribusi soal Anda.
        </p>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Soal saya"
          value={totalCount ?? 0}
          description="Total soal kontribusi"
          icon={<StatIconQuestions />}
          href="/contributor/questions"
        />
        <StatCard
          title="Menunggu review"
          value={pendingCount ?? 0}
          description="Sedang dinilai superuser"
          icon={<StatIconInbox />}
          href="/contributor/questions"
        />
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
          icon={<StatIconUsers />}
          href="/history"
        />
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <ShortcutCard
          href="/contributor/questions"
          title="Kelola soal"
          description="Draft, ajukan review, dan pantau status soal."
        />
        <ShortcutCard
          href="/ujian"
          title="Mulai ujian"
          description="Pilih kategori dan kerjakan latihan soal."
        />
        <ShortcutCard
          href="/history"
          title="Riwayat"
          description="Lihat hasil attempt sebelumnya."
        />
      </section>
    </div>
  );
}

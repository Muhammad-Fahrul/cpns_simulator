import Link from 'next/link';
import { redirect } from 'next/navigation';

import { logout } from '@/app/actions';
import AccessStatusBadge from '@/components/AccessStatusBadge';
import CategoryBadge, { getCategoryAccent } from '@/components/CategoryBadge';
import NotificationBell from '@/components/NotificationBell';
import { createClient } from '@/lib/supabase/server';

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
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
  }

  const metadata = user?.user_metadata;
  const name = metadata?.full_name ?? metadata?.name ?? user?.email ?? 'Pengguna';
  const avatarUrl = metadata?.avatar_url ?? metadata?.picture;

  const [{ data: clusters, error: clustersError }, { data: requests, error: requestsError }, { data: contributorStatus }] = user
    ? await Promise.all([
        supabase
          .from('question_clusters')
          .select('owner_id, category_id, category_code, category_name, owner_name, question_count')
          .not('owner_id', 'is', null)
          .neq('owner_id', user.id)
          .order('category_code')
          .order('owner_name'),
        supabase
          .from('question_access_requests')
          .select('owner_id, category_id, status')
          .eq('requester_id', user.id),
        supabase
          .from('contributor_applications')
          .select('id')
          .eq('user_id', user.id)
          .eq('status', 'approved')
          .maybeSingle(),
      ])
    : [
        { data: null, error: null },
        { data: null, error: null },
        { data: null },
      ];

  if (clustersError || requestsError) {
    throw new Error(
      `Gagal memuat data dasbor: ${clustersError?.message ?? requestsError?.message}`,
    );
  }

  type ClusterItem = NonNullable<typeof clusters>[number];

  const statusByCluster = new Map(
    (requests ?? []).map((request) => [
      `${request.owner_id}:${request.category_id}`,
      request.status,
    ]),
  );

  const grouped = new Map<string, ClusterItem[]>();
  (clusters ?? []).forEach((cluster) => {
    const key = cluster.category_code;
    grouped.set(key, [...(grouped.get(key) ?? []), cluster]);
  });

  const orderedCodes = [
    ...new Set([
      'TWK',
      'TIU',
      'TKP',
      ...[...grouped.keys()].filter((code) => !['TWK', 'TIU', 'TKP'].includes(code)),
    ]),
  ];
  const totalClusters = clusters?.length ?? 0;
  const totalQuestions =
    clusters?.reduce((sum, cluster) => sum + (cluster.question_count ?? 0), 0) ?? 0;

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-5xl">
        {user ? (
          <div className="space-y-6">
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-blue-600 to-sky-600 p-6 text-white shadow-lg sm:p-8">
              <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
              <div className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-sky-300/20 blur-2xl" />

              <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-4">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt=""
                      className="h-14 w-14 rounded-full ring-4 ring-white/30"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/20 text-xl font-bold ring-4 ring-white/30">
                      {name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <p className="text-sm text-blue-100">Login sebagai</p>
                    <h1 className="text-2xl font-bold text-white">{name}</h1>
                    <p className="text-sm text-blue-100">{user.email}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href="/history"
                    className="rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-white ring-1 ring-inset ring-white/25 transition hover:bg-white/20"
                  >
                    Riwayat
                  </Link>
                  <Link
                    href={contributorStatus ? '/contributor/questions' : '/contributor/apply'}
                    className="rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-white ring-1 ring-inset ring-white/25 transition hover:bg-white/20"
                  >
                    Kontributor
                  </Link>
                  <Link
                    href="/contributor/access"
                    className="rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-white ring-1 ring-inset ring-white/25 transition hover:bg-white/20"
                  >
                    Kelola akses
                  </Link>
                  <Link
                    href="/clusters"
                    className="rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-white ring-1 ring-inset ring-white/25 transition hover:bg-white/20"
                  >
                    Semua cluster
                  </Link>
                  <NotificationBell />
                  <form action={logout}>
                    <button
                      type="submit"
                      className="rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-white ring-1 ring-inset ring-white/25 transition hover:bg-white/20"
                    >
                      Logout
                    </button>
                  </form>
                </div>
              </div>

              <div className="relative mt-8 flex items-center gap-8 text-sm">
                <div>
                  <p className="text-2xl font-bold text-white">{totalClusters}</p>
                  <p className="text-blue-100">Cluster user lain</p>
                </div>
                <div className="h-10 w-px bg-white/25" />
                <div>
                  <p className="text-2xl font-bold text-white">{totalQuestions}</p>
                  <p className="text-blue-100">Total soal tersedia</p>
                </div>
              </div>
            </section>

            <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">Cluster soal user lain</h2>
                  <p className="mt-2 text-sm text-slate-600">
                    Pilih cluster untuk melihat detail dan meminta akses kepada pemilik soal.
                  </p>
                </div>
                {totalClusters > 0 && (
                  <Link
                    href="/clusters"
                    className="shrink-0 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-blue-400 hover:text-blue-700"
                  >
                    Lihat semua cluster →
                  </Link>
                )}
              </div>

              {totalClusters > 0 ? (
                <div className="mt-8 space-y-10">
                  {orderedCodes
                    .filter((code) => grouped.has(code))
                    .map((code) => {
                      const categoryClusters = grouped.get(code) ?? [];
                      return (
                        <section key={code}>
                          <div className="flex items-center gap-3">
                            <CategoryBadge code={code} />
                            <p className="text-sm text-slate-500">
                              {categoryClusters[0]?.category_name}
                            </p>
                            <p className="text-sm text-slate-400">
                              · {categoryClusters.length} cluster
                            </p>
                          </div>
                          <div className="mt-4 grid gap-4 md:grid-cols-2">
                            {categoryClusters.map((cluster) => {
                              const accent = getCategoryAccent(code);
                              const status = statusByCluster.get(
                                `${cluster.owner_id}:${cluster.category_id}`,
                              );
                              return (
                                <Link
                                  key={`${cluster.owner_id}-${cluster.category_id}`}
                                  href={`/clusters/${encodeURIComponent(cluster.owner_id!)}/${encodeURIComponent(cluster.category_id)}`}
                                  className={`group rounded-2xl border border-slate-200 p-5 transition hover:-translate-y-0.5 hover:shadow-md ${accent.card}`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <CategoryBadge code={code} />
                                    <AccessStatusBadge status={status} />
                                  </div>
                                  <div className="mt-4 flex items-center gap-3">
                                    <div
                                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${accent.avatar}`}
                                    >
                                      {cluster.owner_name.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="truncate font-semibold text-slate-900">
                                        {cluster.owner_name}
                                      </p>
                                      <p className="truncate text-sm text-slate-500">
                                        {cluster.category_name}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="mt-4 flex items-center justify-between">
                                    <p className="text-sm text-slate-500">
                                      {cluster.question_count} soal
                                    </p>
                                    <p className="text-sm font-medium text-blue-600 transition group-hover:translate-x-0.5">
                                      {status === 'approved' ? 'Lihat detail' : 'Minta akses'} →
                                    </p>
                                  </div>
                                </Link>
                              );
                            })}
                          </div>
                        </section>
                      );
                    })}
                </div>
              ) : (
                <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
                  <p className="text-sm text-slate-600">Belum ada cluster soal dari user lain.</p>
                  <p className="mt-1 text-sm text-slate-400">
                    Cek kembali nanti — cluster baru akan muncul di sini.
                  </p>
                </div>
              )}
            </section>
          </div>
        ) : (
          <div className="rounded-3xl bg-white p-10 text-center shadow-sm">
            <p className="text-sm font-semibold uppercase tracking-widest text-blue-600">
              CPNS Simulator
            </p>
            <h1 className="mt-3 text-3xl font-bold text-slate-900">Latihan soal CPNS</h1>
            <p className="mt-2 text-slate-600">Login untuk mulai mengerjakan latihan.</p>
            <a
              href="/login"
              className="mt-6 inline-block rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700"
            >
              Login with Google
            </a>
          </div>
        )}
      </div>
    </main>
  );
}
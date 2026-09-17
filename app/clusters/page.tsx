import Link from 'next/link';
import { redirect } from 'next/navigation';

import { logout, requestQuestionAccess } from '@/app/actions';
import NotificationBell from '@/components/NotificationBell';
import { createClient } from '@/lib/supabase/server';

export default async function AccessibleClustersPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const [{ data: clusters, error: clustersError }, { data: requests, error: requestsError }] =
    await Promise.all([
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
    ]);

  if (clustersError || requestsError) {
    throw new Error(
      `Gagal memuat cluster user lain: ${clustersError?.message ?? requestsError?.message}`,
    );
  }

  const statusByCluster = new Map(
    (requests ?? []).map((request) => [
      `${request.owner_id}:${request.category_id}`,
      request.status,
    ]),
  );
  const grouped = new Map<string, typeof clusters>();
  (clusters ?? []).forEach((cluster) => {
    const key = cluster.category_code;
    grouped.set(key, [...(grouped.get(key) ?? []), cluster]);
  });

  return (
    <main className="min-h-screen bg-slate-100 px-6 py-10">
      <div className="mx-auto max-w-4xl rounded-2xl bg-white p-8 shadow-sm">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-blue-600">Latihan</p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">Cluster user lain</h1>
            <p className="mt-2 text-sm text-slate-600">
              Hanya cluster yang pemiliknya sudah menyetujui permintaan akses Anda yang dapat dimulai.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/" className="rounded-lg border px-4 py-2 text-sm">Beranda</Link>
            <NotificationBell />
            <form action={logout}><button className="rounded-lg border px-4 py-2 text-sm" type="submit">Logout</button></form>
          </div>
        </header>

        <div className="mt-8 space-y-8">
          {[...grouped.entries()].map(([code, categoryClusters]) => (
            <section key={code}>
              <h2 className="text-xl font-bold text-slate-900">{code}</h2>
              <p className="text-sm text-slate-500">{categoryClusters[0]?.category_name}</p>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {categoryClusters.map((cluster) => {
                  const key = `${cluster.owner_id}:${cluster.category_id}`;
                  const status = statusByCluster.get(key);
                  return (
                    <div key={`${cluster.owner_id}-${cluster.category_id}`} className="rounded-xl border p-4">
                      <p className="font-semibold text-slate-900">{cluster.owner_name}</p>
                      <p className="mt-1 text-sm text-slate-500">{cluster.question_count} soal</p>
                      {status === 'approved' ? (
                        <Link
                          href={`/quiz/${code}?owner=${cluster.owner_id}`}
                          className="mt-3 inline-block rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white"
                        >
                          Mulai cluster
                        </Link>
                      ) : (
                        <form action={requestQuestionAccess} className="mt-3">
                          <input type="hidden" name="ownerId" value={cluster.owner_id ?? ''} />
                          <input type="hidden" name="categoryId" value={cluster.category_id} />
                          <button
                            type="submit"
                            disabled={status === 'pending'}
                            className="rounded-lg border border-blue-300 px-3 py-2 text-sm font-medium text-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {status === 'pending'
                              ? 'Menunggu persetujuan'
                              : status === 'rejected' || status === 'revoked'
                                ? 'Minta akses ulang'
                                : 'Minta akses'}
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
          {!grouped.size && (
            <p className="rounded-lg bg-slate-50 p-5 text-center text-sm text-slate-500">
              Belum ada cluster user lain.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}

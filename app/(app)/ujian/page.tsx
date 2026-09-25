import Link from 'next/link';
import { redirect } from 'next/navigation';

import { requestQuestionAccess } from '@/app/actions';
import AccessStatusBadge from '@/components/AccessStatusBadge';
import CategoryBadge, { getCategoryAccent } from '@/components/CategoryBadge';
import { createClient } from '@/lib/supabase/server';

export default async function UjianPage() {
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[40px] font-bold leading-tight text-ink">Ujian</h1>
        <p className="mt-1 max-w-[60ch] text-base text-ink-muted">
          Pilih cluster soal user lain. Hanya cluster yang pemiliknya sudah menyetujui permintaan
          akses Anda yang dapat dimulai.
        </p>
      </div>

      {grouped.size > 0 ? (
        <div className="space-y-8">
          {[...grouped.entries()].map(([code, categoryClusters]) => (
            <section key={code} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-3">
                <CategoryBadge code={code} />
                <p className="text-sm text-ink-muted">{categoryClusters[0]?.category_name}</p>
                <p className="text-sm text-ink-muted">
                  {categoryClusters.length} cluster
                </p>
              </div>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {categoryClusters.map((cluster) => {
                  const accent = getCategoryAccent(code);
                  const status = statusByCluster.get(
                    `${cluster.owner_id}:${cluster.category_id}`,
                  );
                  return (
                    <div
                      key={`${cluster.owner_id}-${cluster.category_id}`}
                      className={`rounded-xl border border-slate-200 bg-white p-5 ${accent.card}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${accent.avatar}`}
                          >
                            {cluster.owner_name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-ink">
                              {cluster.owner_name}
                            </p>
                            <p className="text-sm text-ink-muted">
                              {cluster.question_count} soal
                            </p>
                          </div>
                        </div>
                        <AccessStatusBadge status={status} />
                      </div>

                      <div className="mt-4">
                        {status === 'approved' ? (
                          <Link
                            href={`/quiz/${encodeURIComponent(code)}?owner=${encodeURIComponent(cluster.owner_id!)}`}
                            className="inline-block rounded-full bg-ink px-4 py-2 text-sm font-medium text-white"
                          >
                            Mulai cluster →
                          </Link>
                        ) : (
                          <form action={requestQuestionAccess}>
                            <input
                              type="hidden"
                              name="ownerId"
                              value={cluster.owner_id ?? ''}
                            />
                            <input type="hidden" name="categoryId" value={cluster.category_id} />
                            <button
                              type="submit"
                              disabled={status === 'pending'}
                              className="rounded-full border border-ink bg-white px-4 py-2 text-sm font-medium text-ink disabled:cursor-not-allowed disabled:opacity-50"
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
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm text-ink-muted">Belum ada cluster user lain.</p>
        </div>
      )}
    </div>
  );
}

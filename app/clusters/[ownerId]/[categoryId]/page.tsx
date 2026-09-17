import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { logout, requestQuestionAccess } from '@/app/actions';
import AccessStatusBadge from '@/components/AccessStatusBadge';
import CategoryBadge, { getCategoryAccent } from '@/components/CategoryBadge';
import NotificationBell from '@/components/NotificationBell';
import { createClient } from '@/lib/supabase/server';

type ClusterDetailPageProps = {
  params: Promise<{ ownerId: string; categoryId: string }>;
};

export default async function ClusterDetailPage({ params }: ClusterDetailPageProps) {
  const { ownerId, categoryId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');
  if (ownerId === user.id) redirect('/');

  const [{ data: cluster, error: clusterError }, { data: request, error: requestError }] =
    await Promise.all([
      supabase
        .from('question_clusters')
        .select('owner_id, category_id, category_code, category_name, owner_name, question_count')
        .eq('owner_id', ownerId)
        .eq('category_id', categoryId)
        .maybeSingle(),
      supabase
        .from('question_access_requests')
        .select('status')
        .eq('owner_id', ownerId)
        .eq('requester_id', user.id)
        .eq('category_id', categoryId)
        .maybeSingle(),
    ]);

  if (clusterError || requestError) {
    throw new Error(
      `Gagal memuat detail cluster: ${clusterError?.message ?? requestError?.message}`,
    );
  }
  if (!cluster) notFound();

  const status = request?.status;
  const accent = getCategoryAccent(cluster.category_code);

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/"
            className="text-sm font-medium text-slate-600 transition hover:text-blue-600"
          >
            ← Beranda
          </Link>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <form action={logout}>
              <button
                type="submit"
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700"
              >
                Logout
              </button>
            </form>
          </div>
        </div>

        <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <CategoryBadge code={cluster.category_code} />
            <AccessStatusBadge status={status} />
          </div>

          <div className="mt-6 flex items-center gap-4">
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-xl font-bold ${accent.avatar}`}
            >
              {cluster.owner_name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-3xl font-bold text-slate-900">
                {cluster.owner_name}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {cluster.category_name} · {cluster.question_count} soal
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl bg-slate-50 p-5 text-sm text-slate-600">
            Cluster ini berisi {cluster.question_count} soal. Minta akses kepada pemilik untuk
            mulai mengerjakan soal.
          </div>

          {status === 'approved' ? (
            <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-emerald-700">Anda sudah memiliki akses ke cluster ini.</p>
              <Link
                href={`/quiz/${encodeURIComponent(cluster.category_code) ?? ''}?owner=${encodeURIComponent(ownerId)}`}
                className="rounded-xl bg-blue-600 px-5 py-3 font-medium text-white shadow-sm transition hover:bg-blue-700"
              >
                Mulai cluster
              </Link>
            </div>
          ) : (
            <form action={requestQuestionAccess} className="mt-6">
              <input type="hidden" name="ownerId" value={ownerId} />
              <input type="hidden" name="categoryId" value={categoryId} />
              <button
                type="submit"
                disabled={status === 'pending'}
                className="w-full rounded-xl bg-blue-600 px-5 py-3 font-medium text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {status === 'pending'
                  ? 'Menunggu persetujuan pemilik'
                  : status === 'rejected'
                    ? 'Minta akses ulang'
                    : status === 'revoked'
                      ? 'Minta akses ulang'
                      : 'Minta akses kepada pemilik'}
              </button>
              {status === 'pending' && (
                <p className="mt-3 rounded-lg bg-amber-50 p-3 text-center text-sm text-amber-800">
                  Owner akan memberi tahu Anda begitu permintaan disetujui.
                </p>
              )}
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
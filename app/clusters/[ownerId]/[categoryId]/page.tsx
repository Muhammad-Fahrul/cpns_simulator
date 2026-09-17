import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { logout, requestQuestionAccess } from '@/app/actions';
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
  return (
    <main className="min-h-screen bg-slate-100 px-6 py-10">
      <div className="mx-auto max-w-2xl rounded-2xl bg-white p-8 shadow-sm">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className="text-sm font-medium text-blue-600 hover:underline">
            ← Beranda
          </Link>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <form action={logout}>
              <button type="submit" className="rounded-lg border px-4 py-2 text-sm">Logout</button>
            </form>
          </div>
        </header>

        <div className="mt-10">
          <p className="text-sm font-bold uppercase tracking-widest text-blue-600">
            {cluster.category_code}
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">{cluster.owner_name}</h1>
          <p className="mt-2 text-slate-600">{cluster.category_name}</p>
          <p className="mt-6 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
            Cluster ini berisi {cluster.question_count} soal. Minta akses kepada pemilik untuk
            mulai mengerjakan soal.
          </p>

          {status === 'approved' ? (
            <Link
              href={`/quiz/${encodeURIComponent(cluster.category_code) ?? ''}?owner=${encodeURIComponent(ownerId)}`}
              className="mt-6 inline-block rounded-lg bg-blue-600 px-5 py-3 font-medium text-white"
            >
              Mulai cluster
            </Link>
          ) : (
            <form action={requestQuestionAccess} className="mt-6">
              <input type="hidden" name="ownerId" value={ownerId} />
              <input type="hidden" name="categoryId" value={categoryId} />
              <button
                type="submit"
                disabled={status === 'pending'}
                className="rounded-lg bg-blue-600 px-5 py-3 font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {status === 'pending'
                  ? 'Menunggu persetujuan pemilik'
                  : status === 'rejected' || status === 'revoked'
                    ? 'Minta akses ulang'
                    : 'Minta akses'}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}

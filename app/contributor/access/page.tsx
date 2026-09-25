import { redirect } from 'next/navigation';

import {
  approveQuestionAccess,
  rejectQuestionAccess,
  revokeQuestionAccess,
  requestQuestionAccess,
} from '@/app/actions';
import { createClient } from '@/lib/supabase/server';

export default async function ContributorAccessPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const [{ data: requests, error }, { data: clusters, error: clustersError }, { data: outgoing, error: outgoingError }] =
    await Promise.all([
      supabase
        .from('question_access_requests')
        .select('id, requester_id, category_id, status, requested_at, decided_at, categories(code, name)')
        .eq('owner_id', user.id)
        .order('requested_at', { ascending: false }),
      supabase
        .from('question_clusters')
        .select('owner_id, category_id, category_code, category_name, owner_name, question_count')
        .neq('owner_id', user.id)
        .order('category_code')
        .order('owner_name'),
      supabase
        .from('question_access_requests')
        .select('owner_id, category_id, status')
        .eq('requester_id', user.id),
    ]);

  if (error || clustersError || outgoingError) {
    throw new Error(
      `Gagal memuat akses soal: ${error?.message ?? clustersError?.message ?? outgoingError?.message}`,
    );
  }

  const outgoingByCluster = new Map(
    (outgoing ?? []).map((item) => [`${item.owner_id}:${item.category_id}`, item.status]),
  );

  return (
    <main className="bg-canvas px-6 py-10">
      <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-8">
        <h1 className="text-[40px] font-bold leading-tight text-ink">Kelola akses soal</h1>
        <p className="mt-2 max-w-[60ch] text-base text-ink-muted">
          Minta akses cluster user lain, atau setujui dan cabut akses ke cluster soal Anda.
        </p>

        <div className="mt-8 space-y-4">
          <h2 className="text-[28px] font-bold leading-tight text-ink">Minta akses cluster user lain</h2>
          {(clusters ?? []).map((cluster) => {
            const key = `${cluster.owner_id}:${cluster.category_id}`;
            const status = outgoingByCluster.get(key);
            return (
              <article key={`${cluster.owner_id}-${cluster.category_id}`} className="rounded-xl border border-slate-200 p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{cluster.owner_name}</p>
                    <p className="text-sm text-ink-muted">{cluster.category_code}</p>
                    <p className="text-sm text-ink-muted">{cluster.question_count} soal</p>
                    <p className="text-sm text-ink-muted">Status: {status ?? 'Belum diminta'}</p>
                  </div>
                  <form action={requestQuestionAccess}>
                    <input type="hidden" name="ownerId" value={cluster.owner_id ?? ''} />
                    <input type="hidden" name="categoryId" value={cluster.category_id} />
                      <button
                        type="submit"
                        disabled={status === 'pending' || status === 'approved'}
                        className="rounded-full border border-ink px-4 py-2 text-sm font-medium text-ink disabled:cursor-not-allowed disabled:opacity-50"
                      >
                      {status === 'approved' ? 'Sudah disetujui' : status === 'pending' ? 'Menunggu' : 'Minta akses'}
                    </button>
                  </form>
                </div>
              </article>
            );
          })}
          <h2 className="pt-6 text-[28px] font-bold leading-tight text-ink">Permintaan ke cluster saya</h2>
          {requests?.map((request) => {
            const category = Array.isArray(request.categories)
              ? request.categories[0]
              : request.categories;
            return (
              <article key={request.id} className="rounded-xl border border-slate-200 p-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {category?.code ?? 'Kategori'} · requester
                    </p>
                    <p className="mt-1 break-all text-sm text-slate-500">
                      {request.requester_id}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      Diajukan {new Date(request.requested_at).toLocaleString('id-ID')}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      request.status === 'approved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : request.status === 'pending'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {request.status}
                  </span>
                </div>
                {request.status === 'pending' && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <form action={approveQuestionAccess}>
                      <input type="hidden" name="requestId" value={request.id} />
                      <button type="submit" className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-medium text-white">
                        Setujui
                      </button>
                    </form>
                    <form action={rejectQuestionAccess}>
                      <input type="hidden" name="requestId" value={request.id} />
                      <button type="submit" className="rounded-full bg-red-600 px-4 py-2 text-sm font-medium text-white">
                        Tolak
                      </button>
                    </form>
                  </div>
                )}
                {request.status === 'approved' && (
                  <form action={revokeQuestionAccess} className="mt-4">
                    <input type="hidden" name="requestId" value={request.id} />
                      <button type="submit" className="rounded-full border border-red-300 px-4 py-2 text-sm font-medium text-red-700">
                        Cabut akses
                      </button>
                  </form>
                )}
              </article>
            );
          })}
          {!requests?.length && (
            <p className="rounded-lg bg-slate-50 p-5 text-center text-sm text-slate-500">
              Belum ada permintaan akses ke cluster Anda.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}

import { redirect } from 'next/navigation';

import {
  approveQuestionAccess,
  rejectQuestionAccess,
  revokeQuestionAccess,
  requestQuestionAccess,
} from '@/app/actions';
import FilterSelect from '@/components/FilterSelect';
import TabLink from '@/components/TabLink';
import { createClient } from '@/lib/supabase/server';

const REQUEST_STATUS_OPTIONS = [
  { value: '', label: 'Semua status' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Disetujui' },
  { value: 'rejected', label: 'Ditolak' },
  { value: 'revoked', label: 'Dicabut' },
];

const VALID_REQUEST_STATUSES = ['pending', 'approved', 'rejected', 'revoked'] as const;
const VALID_VIEWS = ['minta', 'masuk'] as const;

type AccessPageProps = {
  searchParams: Promise<{ req?: string; view?: string }>;
};

export default async function ContributorAccessPage({ searchParams }: AccessPageProps) {
  const { req, view } = await searchParams;
  const statusFilter = VALID_REQUEST_STATUSES.includes(req as (typeof VALID_REQUEST_STATUSES)[number])
    ? (req as string)
    : '';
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

  const visibleRequests = (requests ?? []).filter(
    (request) => !statusFilter || request.status === statusFilter,
  );
  const pendingIncoming = (requests ?? []).filter((request) => request.status === 'pending').length;
  const activeView: (typeof VALID_VIEWS)[number] = VALID_VIEWS.includes(
    view as (typeof VALID_VIEWS)[number],
  )
    ? (view as (typeof VALID_VIEWS)[number])
    : pendingIncoming > 0
      ? 'masuk'
      : 'minta';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[18px] font-bold leading-tight text-ink">Kelola akses</h1>
        <p className="mt-2 max-w-[60ch] text-base text-ink-muted">
          {activeView === 'masuk'
            ? 'Setujui atau cabut akses ke cluster soal Anda.'
            : 'Minta akses cluster soal milik user lain.'}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <TabLink basePath="/contributor/access" param="view" value="minta" label="Minta akses" active={activeView === 'minta'} preserve={{ req: statusFilter }} />
          <TabLink basePath="/contributor/access" param="view" value="masuk" label="Permintaan masuk" active={activeView === 'masuk'} preserve={{ req: statusFilter }} />
        </div>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        {activeView === 'minta' ? (
          <div className="space-y-4">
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
            {(clusters ?? []).length === 0 && (
              <p className="rounded-lg bg-slate-50 p-5 text-center text-sm text-ink-muted">
                Belum ada cluster user lain.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <FilterSelect name="req" label="Status" value={statusFilter} options={REQUEST_STATUS_OPTIONS} />
            </div>
            {visibleRequests.map((request) => {
              const category = Array.isArray(request.categories)
                ? request.categories[0]
                : request.categories;
              return (
                <article key={request.id} className="rounded-xl border border-slate-200 p-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div>
                      <p className="font-semibold text-ink">
                        {category?.code ?? 'Kategori'}, peminta
                      </p>
                      <p className="mt-1 break-all text-sm text-ink-muted">
                        {request.requester_id}
                      </p>
                      <p className="mt-2 text-xs text-ink-muted">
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
            {visibleRequests.length === 0 && (
              <p className="rounded-lg bg-slate-50 p-5 text-center text-sm text-ink-muted">
                Belum ada permintaan akses ke cluster Anda.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

import Link from 'next/link';
import { redirect } from 'next/navigation';

import { requestQuestionAccess } from '@/app/actions';
import AccessStatusBadge from '@/components/AccessStatusBadge';
import CategoryBadge, { getCategoryAccent } from '@/components/CategoryBadge';
import FilterSelect from '@/components/FilterSelect';
import TabLink from '@/components/TabLink';
import { AdminShell } from '@/components/admin/AdminShell';
import { createClient } from '@/lib/supabase/server';
import { appNavItems, appRoleLabel } from '@/lib/nav';
import { CATEGORY_ORDER, groupBySubcategory } from '@/lib/quiz/filter';

type QuizIndexPageProps = {
  searchParams: Promise<{ cat?: string; tab?: string }>;
};

const VALID_TABS = ['latihan', 'ujian'] as const;

export default async function QuizIndexPage({ searchParams }: QuizIndexPageProps) {
  const { cat, tab } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const [{ data: profile }, { data: approvedApplication }] = await Promise.all([
    supabase.from('profiles').select('nama').eq('id', user.id).maybeSingle(),
    supabase
      .from('contributor_applications')
      .select('id')
      .eq('user_id', user.id)
      .eq('status', 'approved')
      .maybeSingle(),
  ]);
  const approved = Boolean(approvedApplication);

  const activeTab: (typeof VALID_TABS)[number] = VALID_TABS.includes(
    tab as (typeof VALID_TABS)[number],
  )
    ? (tab as (typeof VALID_TABS)[number])
    : 'latihan';

  // Query dibatasi per tab aktif agar tidak dobel fetch.
  const [clustersResult, requestsResult] =
    activeTab === 'ujian'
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
        ])
      : [{ data: null, error: null }, { data: null, error: null }];

  const { data: clusters, error: clustersError } = clustersResult;
  const { data: requests, error: requestsError } = requestsResult;

  const { data: subRows, error: subError } =
    activeTab === 'latihan'
      ? await supabase
          .from('questions')
          .select('subcategory, categories(code)')
          .eq('status', 'approved')
          .range(0, 1999)
      : { data: null, error: null };

  if (clustersError ?? requestsError ?? subError) {
    const err = (clustersError ?? requestsError ?? subError) as { message?: string } | null;
    throw new Error(`Gagal memuat daftar ujian: ${err?.message ?? 'unknown error'}`);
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

  const subGroups = groupBySubcategory(
    (subRows ?? []).map((row) => {
      const categories: unknown = row.categories;
      return {
        categoryCode: Array.isArray(categories)
          ? ((categories[0] as { code?: string } | undefined)?.code ?? null)
          : ((categories as { code?: string } | null | undefined)?.code ?? null),
        subcategory: row.subcategory,
      };
    }),
  );
  const availableCats = [...new Set(subGroups.map((g) => g.categoryCode))];
  const orderedCats = [
    ...CATEGORY_ORDER.filter((code) => availableCats.includes(code)),
    ...availableCats.filter((code) => !CATEGORY_ORDER.includes(code)),
  ];
  const requestedCat = (cat ?? '').toUpperCase();
  const selectedCat = orderedCats.includes(requestedCat) ? requestedCat : (orderedCats[0] ?? null);
  const visibleSubs = selectedCat ? subGroups.filter((g) => g.categoryCode === selectedCat) : [];

  return (
    <AdminShell navItems={appNavItems(approved)} userName={profile?.nama ?? null} roleLabel={appRoleLabel(approved)}>
      <div className="space-y-6">
        <div>
          <h1 className="text-[18px] font-bold leading-tight text-ink">Ujian</h1>
          <p className="mt-2 max-w-[60ch] text-base text-ink-muted">
            {activeTab === 'latihan'
              ? 'Fokus latihan per subkategori dalam satu kategori.'
              : 'Kerjakan cluster soal milik pemilik soal.'}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <TabLink basePath="/quiz" param="tab" value="latihan" label="Latihan" active={activeTab === 'latihan'} preserve={{ cat: cat ?? undefined }} />
            <TabLink basePath="/quiz" param="tab" value="ujian" label="Ujian" active={activeTab === 'ujian'} preserve={{ cat: cat ?? undefined }} />
          </div>
        </div>

        {activeTab === 'latihan' ? (
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            {orderedCats.length === 0 ? (
              <p className="text-sm text-ink-muted">Belum ada soal aksesibel untuk latihan fokus.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <FilterSelect
                    name="cat"
                    label="Kategori"
                    value={selectedCat ?? ''}
                    options={orderedCats.map((code) => ({ value: code, label: code }))}
                  />
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleSubs.map((group) => (
                    <div key={group.subcategory} className="rounded-xl border border-slate-200 p-4">
                      <p className="text-base font-bold text-ink">{group.subcategory}</p>
                      <p className="mt-1 text-sm text-ink-muted">
                        {group.questionCount} soal, {group.categoryCode}
                      </p>
                      <Link
                        href={`/quiz/${encodeURIComponent(group.categoryCode)}/${encodeURIComponent(group.subcategory)}`}
                        className="mt-3 inline-block rounded-full bg-ink px-4 py-2 text-sm font-medium text-white"
                      >
                        Mulai →
                      </Link>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        ) : (
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            {grouped.size > 0 ? (
              <div className="space-y-8">
                {[...grouped.entries()].map(([code, categoryClusters]) => (
                  <section key={code}>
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
          </section>
        )}
      </div>
    </AdminShell>
  );
}

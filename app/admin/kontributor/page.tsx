import FilterSelect from '@/components/FilterSelect';
import { ContributorCluster } from '@/components/admin/ContributorCluster';
import { createClient } from '@/lib/supabase/server';

const CATEGORY_OPTIONS = [
  { value: '', label: 'Semua kategori' },
  { value: 'TWK', label: 'TWK' },
  { value: 'TIU', label: 'TIU' },
  { value: 'TKP', label: 'TKP' },
];

type KontributorPageProps = {
  searchParams: Promise<{ cat?: string }>;
};

export default async function AdminKontributorPage({ searchParams }: KontributorPageProps) {
  const { cat } = await searchParams;
  const categoryFilter = ['TWK', 'TIU', 'TKP'].includes((cat ?? '').toUpperCase())
    ? (cat as string).toUpperCase()
    : '';
  const supabase = await createClient();

  const [profilesResult, clusterBaseResult, approvedQuestionsResult, questionAttemptsResult] =
    await Promise.all([
      supabase
        .from('profiles')
        .select('id, nama, email, created_at')
        .order('created_at', { ascending: false })
        .range(0, 999),
      supabase.from('questions').select('contributor_id, status').range(0, 999),
      supabase
        .from('questions')
        .select('contributor_id')
        .eq('status', 'approved')
        .not('contributor_id', 'is', null)
        .range(0, 999),
      supabase
        .from('questions')
        .select('id, pertanyaan, categories(code), attempt_answers(count)')
        .range(0, 999),
    ]);

  const firstError = [
    profilesResult.error,
    clusterBaseResult.error,
    approvedQuestionsResult.error,
    questionAttemptsResult.error,
  ].find(Boolean);

  if (firstError) {
    throw new Error(`Gagal memuat data kontributor: ${firstError.message}`);
  }

  const profiles = profilesResult.data ?? [];
  const profileById = new Map(profiles.map((item) => [item.id, item]));
  const questionClusters = new Map<string, { status: string | null }[]>();
  (clusterBaseResult.data ?? []).forEach((question) => {
    const key = question.contributor_id ?? 'unassigned';
    const cluster = questionClusters.get(key) ?? [];
    cluster.push({ status: question.status });
    questionClusters.set(key, cluster);
  });

  const approvedQuestionCounts = new Map<string, number>();
  (approvedQuestionsResult.data ?? []).forEach((question) => {
    if (question.contributor_id) {
      approvedQuestionCounts.set(
        question.contributor_id,
        (approvedQuestionCounts.get(question.contributor_id) ?? 0) + 1,
      );
    }
  });
  const contributorRanking = [...approvedQuestionCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const questionAttemptRanking = (questionAttemptsResult.data ?? [])
    .map((question) => {
      const category = Array.isArray(question.categories)
        ? question.categories[0]
        : question.categories;
      const count = Array.isArray(question.attempt_answers)
        ? (question.attempt_answers[0]?.count ?? 0)
        : 0;
      return {
        id: question.id,
        pertanyaan: question.pertanyaan,
        categoryCode: category?.code ?? null,
        count,
      };
    })
    .filter((entry) => entry.count > 0)
    .filter((entry) => !categoryFilter || entry.categoryCode === categoryFilter)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  const topAttemptCount = questionAttemptRanking[0]?.count ?? 0;

  // Fetch only the newest 3 questions per contributor cluster so the section
  // stays light; cluster totals still come from the slim cluster base query.
  const clusterKeys = [...questionClusters.keys()].sort((firstId, secondId) => {
    const firstName =
      profileById.get(firstId)?.nama ?? (firstId === 'unassigned' ? 'Soal umum' : firstId);
    const secondName =
      profileById.get(secondId)?.nama ??
      (secondId === 'unassigned' ? 'Soal umum' : secondId);
    return firstName.localeCompare(secondName, 'id');
  });
  const clusterRowsResults = await Promise.all(
    clusterKeys.map((contributorId) => {
      const base = supabase
        .from('questions')
        .select('id, pertanyaan, status, categories(code, name)')
        .order('submitted_at', { ascending: false })
        .range(0, 2);
      return contributorId === 'unassigned'
        ? base.is('contributor_id', null)
        : base.eq('contributor_id', contributorId);
    }),
  );
  const clusterRowsError = clusterRowsResults.find((result) => result.error)?.error;
  if (clusterRowsError) {
    throw new Error(`Gagal memuat cluster soal: ${clusterRowsError.message}`);
  }
  const clusterRowsById = new Map(
    clusterKeys.map((contributorId, index) => [contributorId, clusterRowsResults[index].data ?? []]),
  );

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-[18px] font-bold leading-tight text-ink">Soal berdasarkan pembuat</h2>
        <p className="mt-1 text-sm text-ink-muted">
          Seluruh soal dikelompokkan berdasarkan contributor dan status review.
        </p>
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {clusterKeys.map((contributorId) => {
            const questions = questionClusters.get(contributorId) ?? [];
            const contributorName =
              profileById.get(contributorId)?.nama ??
              (contributorId === 'unassigned' ? 'Soal umum' : 'Contributor tidak ditemukan');
            const statusCounts = questions.reduce<Record<string, number>>((counts, question) => {
              const key = question.status ?? 'unknown';
              counts[key] = (counts[key] ?? 0) + 1;
              return counts;
            }, {});

            return (
              <ContributorCluster
                key={contributorId}
                contributorId={contributorId === 'unassigned' ? null : contributorId}
                contributorName={contributorName}
                total={questions.length}
                statusCounts={statusCounts}
                rows={clusterRowsById.get(contributorId) ?? []}
              />
            );
          })}
        </div>
        {!questionClusters.size && <p className="mt-5 text-sm text-ink-muted">Belum ada soal.</p>}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-[18px] font-bold leading-tight text-ink">Kontributor paling aktif</h2>
          <div className="mt-4 space-y-2">
            {contributorRanking.map(([id, count], index) => (
              <p key={id} className="flex justify-between text-sm"><span>#{index + 1} {profileById.get(id)?.nama ?? id}</span><strong>{count} soal approved</strong></p>
            ))}
            {!contributorRanking.length && <p className="text-sm text-ink-muted">Belum ada data.</p>}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-[18px] font-bold leading-tight text-ink">Attempt per soal</h2>
          <p className="mt-1 text-sm text-ink-muted">Ranking berdasarkan jawaban yang tersimpan.</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <FilterSelect name="cat" label="Kategori" value={categoryFilter} options={CATEGORY_OPTIONS} />
          </div>
          <div className="mt-4 space-y-3">
            {questionAttemptRanking.map((entry) => (
              <div key={entry.id}>
                <p className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 flex-1 truncate font-medium text-slate-800">
                    {entry.pertanyaan}
                  </span>
                  <strong className="shrink-0 text-ink">{entry.count}</strong>
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">{entry.categoryCode ?? 'Kategori'}</p>
                <div
                  className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
                  role="img"
                  aria-label={`${entry.count} attempt`}
                >
                    <div
                      className="h-full rounded-full bg-accent"
                    style={{
                      width: `${topAttemptCount ? Math.round((entry.count / topAttemptCount) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}
            {!questionAttemptRanking.length && <p className="text-sm text-ink-muted">Belum ada data.</p>}
          </div>
        </div>
      </section>
    </div>
  );
}

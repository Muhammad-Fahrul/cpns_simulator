import Link from 'next/link';
import { redirect } from 'next/navigation';

import FilterSelect from '@/components/FilterSelect';
import { createClient } from '@/lib/supabase/server';

const CATEGORY_OPTIONS = [
  { value: '', label: 'Semua kategori' },
  { value: 'TWK', label: 'TWK' },
  { value: 'TIU', label: 'TIU' },
  { value: 'TKP', label: 'TKP' },
];

type HistoryPageProps = {
  searchParams: Promise<{ cat?: string }>;
};

export default async function HistoryPage({ searchParams }: HistoryPageProps) {
  const { cat } = await searchParams;
  const categoryFilter = ['TWK', 'TIU', 'TKP'].includes((cat ?? '').toUpperCase())
    ? (cat as string).toUpperCase()
    : '';
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: categories } = await supabase
    .from('categories')
    .select('id, code');

  const categoryId = categoryFilter
    ? categories?.find((c) => c.code === categoryFilter)?.id ?? null
    : null;

  if (categoryFilter && !categoryId) {
    throw new Error('Kategori tidak valid.');
  }

  let attemptsQuery = supabase
    .from('attempts')
    .select(
      'id, score, correct_answers, total_questions, created_at, categories(code, name)',
    )
    .order('created_at', { ascending: false });

  if (categoryId) {
    attemptsQuery = attemptsQuery.eq('category_id', categoryId);
  }

  const { data: attempts, error } = await attemptsQuery;

  if (error) {
    throw new Error(`Gagal memuat riwayat latihan: ${error.message}`);
  }

  const list = attempts ?? [];
  const bestScore = list.reduce<number | null>(
    (best, attempt) =>
      attempt.score == null
        ? best
        : best == null
          ? Number(attempt.score)
          : Math.max(best, Number(attempt.score)),
    null,
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-ink-muted">
          {list.length} attempt{bestScore != null ? `, skor terbaik ${bestScore}` : ''}
        </p>
        <h1 className="mt-2 text-[18px] font-bold leading-tight text-ink">Riwayat latihan</h1>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <FilterSelect name="cat" label="Kategori" value={categoryFilter} options={CATEGORY_OPTIONS} />
        </div>
      </div>

      <section className="space-y-4">
        {list.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-base text-ink-muted">Belum ada riwayat latihan.</p>
            <Link
              href="/ujian"
              className="mt-5 inline-block rounded-full bg-ink px-5 py-3 font-medium text-white"
            >
              Mulai ujian →
            </Link>
          </div>
        ) : (
          list.map((attempt) => {
            const category = Array.isArray(attempt.categories)
              ? attempt.categories[0]
              : attempt.categories;

            return (
              <Link
                key={attempt.id}
                href={`/result/${attempt.id}`}
                className="block rounded-xl border border-slate-200 bg-white p-5 transition hover:border-slate-300"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-base font-bold text-ink">
                      {category?.code ?? 'Kategori'}
                    </p>
                    <p className="text-sm text-ink-muted">{category?.name}</p>
                    <p className="mt-2 text-sm text-ink-muted">
                      {new Date(attempt.created_at).toLocaleString('id-ID', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-[28px] font-bold leading-none text-accent">{attempt.score}</p>
                    <p className="mt-1 text-sm text-ink-muted">
                      {attempt.correct_answers} benar dari {attempt.total_questions}
                    </p>
                    <p className="mt-2 text-sm font-medium text-accent">
                      Lihat hasil →
                    </p>
                  </div>
                </div>
              </Link>
            );
          })
        )}
      </section>
    </div>
  );
}

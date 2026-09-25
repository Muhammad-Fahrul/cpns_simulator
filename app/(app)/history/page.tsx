import Link from 'next/link';
import { redirect } from 'next/navigation';

import { logout } from '@/app/actions';
import { createClient } from '@/lib/supabase/server';

export default async function HistoryPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: attempts, error } = await supabase
    .from('attempts')
    .select(
      'id, score, correct_answers, total_questions, created_at, categories(code, name)',
    )
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Gagal memuat riwayat latihan: ${error.message}`);
  }

  return (
    <main className="min-h-screen bg-slate-100 px-6 py-10">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-white p-8 shadow-sm">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-blue-600">
              CPNS Simulator
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">Riwayat latihan</h1>
          </div>
          <form action={logout}>
            <button
              type="submit"
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
            >
              Logout
            </button>
          </form>
        </div>

        <section className="mt-8 space-y-4">
          {attempts.length === 0 ? (
            <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
              <p className="text-slate-600">Belum ada riwayat latihan.</p>
              <Link
                href="/"
                className="mt-5 inline-block rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700"
              >
                Pilih kategori
              </Link>
            </div>
          ) : (
            attempts.map((attempt) => {
              const category = Array.isArray(attempt.categories)
                ? attempt.categories[0]
                : attempt.categories;

              return (
                <Link
                  key={attempt.id}
                  href={`/result/${attempt.id}`}
                  className="block rounded-2xl bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-lg font-bold text-blue-700">
                        {category?.code ?? 'Kategori'}
                      </p>
                      <p className="text-sm text-slate-600">{category?.name}</p>
                      <p className="mt-2 text-sm text-slate-500">
                        {new Date(attempt.created_at).toLocaleString('id-ID', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </p>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-3xl font-bold text-slate-900">{attempt.score}</p>
                      <p className="text-sm text-slate-600">
                        {attempt.correct_answers} benar dari {attempt.total_questions}
                      </p>
                      <p className="mt-2 text-sm font-medium text-blue-600">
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
    </main>
  );
}

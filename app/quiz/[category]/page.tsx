import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import QuizQuestionForm from '@/components/QuizQuestionForm';
import { logout, requestQuestionAccess } from '@/app/actions';
import { createClient } from '@/lib/supabase/server';

type QuizPageProps = {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ owner?: string }>;
};

export default async function QuizPage({ params, searchParams }: QuizPageProps) {
  const { category } = await params;
  const { owner } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: categoryData, error: categoryError } = await supabase
    .from('categories')
    .select('id, code, name')
    .eq('code', category)
    .single();

  if (categoryError || !categoryData) {
    notFound();
  }

  const { data: clusters, error: clustersError } = await supabase
    .from('question_clusters')
    .select('owner_id, category_id, category_code, category_name, owner_name, question_count')
    .eq('category_id', categoryData.id)
    .order('owner_name');

  if (clustersError) {
    throw new Error(`Gagal memuat cluster soal: ${clustersError.message}`);
  }

  const { data: accessRequests, error: accessError } = await supabase
    .from('question_access_requests')
    .select('owner_id, category_id, status')
    .eq('requester_id', user.id)
    .eq('category_id', categoryData.id);

  if (accessError) {
    throw new Error(`Gagal memuat status akses: ${accessError.message}`);
  }

  const accessByOwner = new Map(
    (accessRequests ?? []).map((request) => [request.owner_id, request.status]),
  );
  const visibleClusters = clusters?.filter(
    (cluster) => cluster.owner_id === null || cluster.owner_id === user.id || owner,
  );
  const selectedOwner = owner === 'public' ? null : owner || undefined;
  const selectedCluster = owner
    ? clusters?.find((cluster) => (cluster.owner_id ?? null) === selectedOwner)
    : undefined;

  if (owner && !selectedCluster) {
    notFound();
  }

  const { data: questions, error: questionsError } = selectedCluster
    ? await (selectedOwner
        ? supabase
            .from('questions')
            .select('id, pertanyaan, image_url, image_alt_text, question_options(id, label, teks, image_url)')
            .eq('category_id', categoryData.id)
            .eq('contributor_id', selectedOwner)
            .eq('status', 'approved')
            .order('created_at')
        : supabase
            .from('questions')
            .select('id, pertanyaan, image_url, image_alt_text, question_options(id, label, teks, image_url)')
            .eq('category_id', categoryData.id)
            .is('contributor_id', null)
            .eq('status', 'approved')
            .order('created_at'))
    : { data: [], error: null };

  if (questionsError) {
    throw new Error(`Gagal memuat soal: ${questionsError.message}`);
  }

  return (
    <main className="min-h-screen bg-slate-100 px-6 py-10">
      <div className="mx-auto max-w-3xl rounded-2xl bg-white p-8 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-blue-600">
              Latihan soal
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">
              {categoryData.code} · {categoryData.name}
            </h1>
            {selectedCluster && (
              <p className="mt-2 text-sm text-slate-600">
                Cluster: <strong>{selectedCluster.owner_name}</strong>
              </p>
            )}
          </div>
          <form action={logout}>
            <button type="submit" className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
              Logout
            </button>
          </form>
        </div>

        {!selectedCluster ? (
          <section className="mt-8">
            <h2 className="text-xl font-bold text-slate-900">Pilih cluster soal</h2>
            <p className="mt-2 text-sm text-slate-600">
              Soal contributor dikelompokkan berdasarkan pemiliknya. Ajukan akses jika
              cluster belum terbuka untuk Anda.
            </p>
            <div className="mt-5 space-y-3">
              {visibleClusters?.map((cluster) => {
                const clusterOwner = cluster.owner_id ?? 'public';
                const status = cluster.owner_id
                  ? cluster.owner_id === user.id
                    ? 'approved'
                    : accessByOwner.get(cluster.owner_id)
                  : 'approved';
                return (
                  <div key={clusterOwner} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div>
                        <p className="font-semibold text-slate-900">{cluster.owner_name}</p>
                        <p className="text-sm text-slate-500">
                          {cluster.question_count} soal · {status === 'approved' ? 'Dapat diakses' : status === 'pending' ? 'Menunggu persetujuan' : 'Akses belum diberikan'}
                        </p>
                      </div>
                      {status === 'approved' ? (
                        <Link
                          href={`/quiz/${encodeURIComponent(categoryData.code)}?owner=${encodeURIComponent(clusterOwner)}`}
                          className="rounded-lg bg-blue-600 px-4 py-2 text-center text-sm font-medium text-white"
                        >
                          Mulai cluster
                        </Link>
                      ) : cluster.owner_id ? (
                        <form action={requestQuestionAccess}>
                          <input type="hidden" name="ownerId" value={cluster.owner_id} />
                          <input type="hidden" name="categoryId" value={categoryData.id} />
                          <button
                            type="submit"
                            disabled={status === 'pending'}
                            className="rounded-lg border border-blue-300 px-4 py-2 text-sm font-medium text-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {status === 'pending' ? 'Menunggu persetujuan' : 'Minta akses'}
                          </button>
                        </form>
                      ) : null}
                    </div>
                  </div>
                );
              })}
              {!visibleClusters?.length && (
                <p className="rounded-lg bg-amber-50 p-4 text-amber-800">
                  Belum ada cluster soal milik Anda untuk kategori ini. Buka menu Cluster user lain untuk meminta akses.
                </p>
              )}
            </div>
          </section>
        ) : selectedOwner && !questions?.length ? (
          <div className="mt-8 rounded-lg bg-amber-50 p-4 text-amber-800">
            Akses ke cluster ini belum tersedia atau seluruh soalnya sudah tidak aktif.
          </div>
        ) : questions && questions.length > 0 ? (
          <QuizQuestionForm
            categoryCode={categoryData.code}
            clusterOwnerId={selectedOwner ?? 'public'}
            questions={questions}
          />
        ) : (
          <p className="mt-8 rounded-lg bg-amber-50 p-4 text-amber-800">
            Belum ada soal untuk kategori ini.
          </p>
        )}
      </div>
    </main>
  );
}

import Link from 'next/link';
import { redirect } from 'next/navigation';

import { logout, requestQuestionAccess } from '@/app/actions';
import NotificationBell from '@/components/NotificationBell';
import { createClient } from '@/lib/supabase/server';

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();
    if (profileError) {
      throw new Error(`Gagal memuat profil pengguna: ${profileError.message}`);
    }
    if (profile?.role === 'superuser') {
      redirect('/admin');
    }
  }
  const metadata = user?.user_metadata;
  const name = metadata?.full_name ?? metadata?.name ?? user?.email ?? 'Pengguna';
  const avatarUrl = metadata?.avatar_url ?? metadata?.picture;
  const { data: categories, error: categoriesError } = user
    ? await supabase
        .from('categories')
        .select('id, code, name')
        .order('code')
    : { data: null, error: null };

  if (categoriesError) {
    throw new Error(`Gagal memuat kategori latihan: ${categoriesError.message}`);
  }

  const { data: clusters, error: clustersError } = user
    ? await supabase
        .from('question_clusters')
        .select('owner_id, category_id, category_code, category_name, owner_name, question_count')
        .order('category_code')
        .order('owner_name')
    : { data: null, error: null };

  if (clustersError) {
    throw new Error(`Gagal memuat cluster soal: ${clustersError.message}`);
  }

  const { data: accessRequests, error: accessError } = user
    ? await supabase
        .from('question_access_requests')
        .select('owner_id, category_id, status')
        .eq('requester_id', user.id)
    : { data: null, error: null };

  if (accessError) {
    throw new Error(`Gagal memuat status akses: ${accessError.message}`);
  }

  const accessByCluster = new Map(
    (accessRequests ?? []).map((request) => [
      `${request.owner_id}:${request.category_id}`,
      request.status,
    ]),
  );

  return (
    <main className="min-h-screen bg-slate-100 px-6 py-10">
      <div className="mx-auto max-w-4xl rounded-2xl bg-white p-8 shadow-sm">
        {user ? (
          <>
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                {avatarUrl ? (
                  // Google profile images are supplied by Supabase user metadata.
                  <img src={avatarUrl} alt="" className="h-14 w-14 rounded-full" />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-100 text-xl font-bold text-blue-700">
                    {name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="text-sm text-slate-500">Login sebagai</p>
                  <h1 className="text-2xl font-bold text-slate-900">{name}</h1>
                  <p className="text-sm text-slate-600">{user.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Link
                  href="/history"
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
                >
                  Riwayat
                </Link>
                <Link
                  href="/contributor/apply"
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
                >
                  Contributor
                </Link>
                <Link
                  href="/contributor/access"
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
                >
                  Kelola akses
                </Link>
                <NotificationBell />
                <form action={logout}>
                  <button
                    type="submit"
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
                  >
                    Logout
                  </button>
                </form>
              </div>
            </div>

            <section className="mt-12">
              <h2 className="text-2xl font-bold text-slate-900">Pilih kategori latihan</h2>
              <p className="mt-2 text-slate-600">
                Pilih cluster soal berdasarkan pembuatnya. Soal umum tetap dapat dibaca semua
                pengguna, sedangkan soal contributor memerlukan persetujuan pemilik.
              </p>
              <div className="mt-6 space-y-6">
                {categories?.map((category) => (
                  <section key={category.id} className="rounded-xl border border-slate-200 p-5">
                    <div className="flex items-baseline justify-between gap-3">
                      <div>
                        <p className="text-xl font-bold text-blue-700">{category.code}</p>
                        <p className="text-sm text-slate-600">{category.name}</p>
                      </div>
                      <Link
                        href={`/quiz/${encodeURIComponent(category.code)}`}
                        className="text-sm font-medium text-blue-600 hover:underline"
                      >
                        Lihat semua cluster
                      </Link>
                    </div>
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      {(clusters ?? [])
                        .filter((cluster) => cluster.category_id === category.id)
                        .map((cluster) => {
                          const ownerId = cluster.owner_id ?? 'public';
                          const status = cluster.owner_id
                            ? cluster.owner_id === user.id
                              ? 'approved'
                              : accessByCluster.get(
                                  `${cluster.owner_id}:${cluster.category_id}`,
                                )
                            : 'approved';
                          return (
                            <div key={ownerId} className="rounded-lg bg-slate-50 p-4">
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className="font-semibold text-slate-900">{cluster.owner_name}</p>
                                  <p className="mt-1 text-sm text-slate-500">
                                    {cluster.question_count} soal ·{' '}
                                    {status === 'approved'
                                      ? 'Dapat diakses'
                                      : status === 'pending'
                                        ? 'Menunggu persetujuan'
                                        : 'Privat'}
                                  </p>
                                </div>
                                {status === 'approved' ? (
                                  <Link
                                    href={`/quiz/${encodeURIComponent(category.code)}?owner=${encodeURIComponent(ownerId)}`}
                                    className="text-sm font-medium text-blue-600 hover:underline"
                                  >
                                    Mulai →
                                  </Link>
                                ) : cluster.owner_id ? (
                                  <form action={requestQuestionAccess}>
                                    <input type="hidden" name="ownerId" value={cluster.owner_id} />
                                    <input type="hidden" name="categoryId" value={cluster.category_id} />
                                    <button
                                      type="submit"
                                      disabled={status === 'pending'}
                                      className="text-sm font-medium text-blue-600 disabled:cursor-not-allowed disabled:text-slate-400"
                                    >
                                      {status === 'pending' ? 'Menunggu' : 'Minta akses'}
                                    </button>
                                  </form>
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                      {!clusters?.some((cluster) => cluster.category_id === category.id) && (
                        <p className="text-sm text-slate-500">Belum ada soal approved.</p>
                      )}
                    </div>
                  </section>
                ))}
              </div>
            </section>
          </>
        ) : (
          <div className="text-center">
            <p className="text-sm font-semibold uppercase tracking-widest text-blue-600">
              CPNS Simulator
            </p>
            <h1 className="mt-3 text-3xl font-bold text-slate-900">Latihan soal CPNS</h1>
            <p className="mt-2 text-slate-600">Login untuk mulai mengerjakan latihan.</p>
            <a
              href="/login"
              className="mt-6 inline-block rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700"
            >
              Login with Google
            </a>
          </div>
        )}
      </div>
    </main>
  );
}

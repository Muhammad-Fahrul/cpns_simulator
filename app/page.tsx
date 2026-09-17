import Link from 'next/link';
import { redirect } from 'next/navigation';

import { logout } from '@/app/actions';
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
  const { data: clusters, error: clustersError } = user
    ? await supabase
        .from('question_clusters')
        .select('owner_id, category_id, category_code, category_name, owner_name, question_count')
        .not('owner_id', 'is', null)
        .neq('owner_id', user.id)
        .order('category_code')
        .order('owner_name')
    : { data: null, error: null };

  if (clustersError) {
    throw new Error(`Gagal memuat cluster soal: ${clustersError.message}`);
  }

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
                <Link
                  href="/clusters"
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
                >
                  Semua cluster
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
              <h2 className="text-2xl font-bold text-slate-900">Cluster soal user lain</h2>
              <p className="mt-2 text-slate-600">
                Pilih cluster untuk melihat detail dan meminta akses kepada pemilik soal.
              </p>
              <div className="mt-6 grid gap-4 md:grid-cols-2">
                {clusters?.map((cluster) => (
                  <Link
                    key={`${cluster.owner_id}-${cluster.category_id}`}
                    href={`/clusters/${encodeURIComponent(cluster.owner_id!)}/${encodeURIComponent(cluster.category_id)}`}
                    className="rounded-xl border border-slate-200 p-5 transition hover:border-blue-400 hover:bg-blue-50"
                  >
                    <p className="text-sm font-bold uppercase tracking-wide text-blue-700">
                      {cluster.category_code}
                    </p>
                    <p className="mt-1 font-semibold text-slate-900">{cluster.owner_name}</p>
                    <p className="mt-1 text-sm text-slate-600">{cluster.category_name}</p>
                    <p className="mt-3 text-sm text-slate-500">{cluster.question_count} soal</p>
                    <p className="mt-4 text-sm font-medium text-blue-600">Lihat detail cluster →</p>
                  </Link>
                ))}
              </div>
              {!clusters?.length && (
                <p className="mt-6 rounded-lg bg-slate-50 p-5 text-center text-sm text-slate-500">
                  Belum ada cluster soal user lain.
                </p>
              )}
              {!!clusters?.length && (
                <Link href="/clusters" className="mt-6 inline-block text-sm font-medium text-blue-600 hover:underline">
                  Lihat semua cluster →
                </Link>
              )}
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

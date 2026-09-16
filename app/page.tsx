import { logout } from '@/app/actions';
import { createClient } from '@/lib/supabase/server';

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const metadata = user?.user_metadata;
  const name = metadata?.full_name ?? metadata?.name ?? user?.email ?? 'Pengguna';
  const avatarUrl = metadata?.avatar_url ?? metadata?.picture;

  return (
    <main className="min-h-screen bg-slate-100 px-6 py-10">
      <div className="mx-auto max-w-3xl rounded-2xl bg-white p-8 shadow-sm">
        {user ? (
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
            <form action={logout}>
              <button type="submit" className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
                Logout
              </button>
            </form>
          </div>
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

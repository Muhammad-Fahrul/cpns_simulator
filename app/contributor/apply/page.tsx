import Link from 'next/link';
import { redirect } from 'next/navigation';

import { applyAsContributor, logout } from '@/app/actions';
import { createClient } from '@/lib/supabase/server';

type ApplyPageProps = {
  searchParams: Promise<{ submitted?: string }>;
};

export default async function ApplyContributorPage({ searchParams }: ApplyPageProps) {
  const { submitted } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: application, error } = await supabase
    .from('contributor_applications')
    .select('status, rejection_reason')
    .eq('user_id', user.id)
    .order('applied_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`Gagal memuat status application: ${error.message}`);
  }

  return (
    <main className="min-h-screen bg-slate-100 px-6 py-10">
      <div className="mx-auto max-w-2xl rounded-2xl bg-white p-8 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-blue-600">
              Contributor
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">Daftar contributor</h1>
          </div>
          <form action={logout}>
            <button type="submit" className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
              Logout
            </button>
          </form>
        </div>

        {submitted === '1' && (
          <p className="mt-6 rounded-lg bg-emerald-50 p-4 text-emerald-800">
            Pengajuan berhasil dikirim dan sedang menunggu review superuser.
          </p>
        )}

        {application?.status === 'pending' ? (
          <p className="mt-6 rounded-lg bg-amber-50 p-4 text-amber-800">
            Pengajuan Anda sedang diproses. Silakan tunggu review superuser.
          </p>
        ) : (
          <>
            {application?.status === 'rejected' && (
              <p className="mt-6 rounded-lg bg-red-50 p-4 text-red-800">
                Pengajuan sebelumnya ditolak: {application.rejection_reason ?? 'Tidak ada alasan.'}
              </p>
            )}
            {application?.status === 'approved' ? (
              <div className="mt-6">
                <p className="rounded-lg bg-emerald-50 p-4 text-emerald-800">
                  Anda sudah menjadi contributor approved.
                </p>
                <Link
                  href="/contributor/questions/new"
                  className="mt-5 inline-block rounded-lg bg-blue-600 px-5 py-3 font-medium text-white"
                >
                  Submit soal baru
                </Link>
              </div>
            ) : (
              <form action={applyAsContributor} className="mt-8 space-y-5">
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Nama lengkap</span>
                  <input required name="nama_lengkap" className="mt-1 w-full rounded-lg border p-3" />
                </label>
                <fieldset>
                  <legend className="text-sm font-medium text-slate-700">Kategori diminati</legend>
                  <div className="mt-2 flex flex-wrap gap-4">
                    {['TWK', 'TIU', 'TKP'].map((category) => (
                      <label key={category} className="flex items-center gap-2">
                        <input type="checkbox" name="kategori_diminati" value={category} />
                        {category}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Sumber tahu aplikasi</span>
                  <select required name="sumber_tahu_app" className="mt-1 w-full rounded-lg border p-3" defaultValue="">
                    <option value="" disabled>Pilih sumber</option>
                    <option value="teman">Teman</option>
                    <option value="media_sosial">Media sosial</option>
                    <option value="komunitas">Komunitas</option>
                    <option value="lainnya">Lainnya</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Alasan ingin menjadi contributor</span>
                  <textarea required name="alasan" rows={5} className="mt-1 w-full rounded-lg border p-3" />
                </label>
                <button type="submit" className="w-full rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700">
                  Kirim pengajuan
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </main>
  );
}

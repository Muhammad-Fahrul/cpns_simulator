import Link from 'next/link';
import { redirect } from 'next/navigation';

import { applyAsContributor } from '@/app/actions';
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
    <main className="bg-canvas px-6 py-10">
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-8">
        <h1 className="text-[40px] font-bold leading-tight text-ink">Daftar kontributor</h1>
        <p className="mt-2 max-w-[60ch] text-base text-ink-muted">
          Kontributor yang disetujui dapat menambah dan mengimpor soal latihan.
        </p>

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
                  href="/contributor/questions"
                  className="mt-5 inline-block rounded-full bg-ink px-5 py-3 font-medium text-white"
                >
                  Buka soal saya →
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
                <button type="submit" className="w-full rounded-full bg-ink px-5 py-3 font-medium text-white">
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

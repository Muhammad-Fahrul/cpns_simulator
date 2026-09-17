import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { approveQuestion, rejectQuestion, logout } from '@/app/actions';
import { createClient } from '@/lib/supabase/server';

type ReviewPageProps = {
  params: Promise<{ contributorId: string }>;
};

const scoreClasses: Record<number, string> = {
  1: 'border-red-200 bg-red-50 text-red-800',
  2: 'border-orange-200 bg-orange-50 text-orange-800',
  3: 'border-yellow-200 bg-yellow-50 text-yellow-800',
  4: 'border-lime-200 bg-lime-50 text-lime-800',
  5: 'border-green-200 bg-green-100 text-green-900',
};

export default async function ContributorReviewPage({ params }: ReviewPageProps) {
  const { contributorId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profileError || profile?.role !== 'superuser') {
    redirect('/');
  }

  const [contributorResult, questionsResult] = await Promise.all([
    supabase.from('profiles').select('id, nama, email').eq('id', contributorId).maybeSingle(),
    supabase
      .from('questions')
      .select(
        'id, pertanyaan, subcategory, konteks, pembahasan, image_url, image_alt_text, contributor_id, submitted_at, status, categories(code, name), question_options(id, label, teks, is_kunci_jawaban, indikator_kualitas, skor, urutan), question_images(id, image_url, label, urutan)',
      )
      .eq('contributor_id', contributorId)
      .eq('status', 'pending_review')
      .order('submitted_at', { ascending: true }),
  ]);

  if (contributorResult.error || questionsResult.error) {
    throw new Error(
      `Gagal memuat review contributor: ${
        contributorResult.error?.message ?? questionsResult.error?.message
      }`,
    );
  }
  if (!contributorResult.data) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-slate-100 px-6 py-10">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="flex flex-col justify-between gap-4 rounded-2xl bg-slate-900 p-8 text-white sm:flex-row sm:items-center">
          <div>
            <Link href="/admin" className="text-sm text-blue-300 hover:underline">
              ← Kembali ke dashboard
            </Link>
            <h1 className="mt-3 text-3xl font-bold">
              Review soal {contributorResult.data.nama ?? 'Contributor'}
            </h1>
            <p className="mt-2 text-slate-300">{contributorResult.data.email}</p>
          </div>
          <form action={logout}>
            <button type="submit" className="rounded-lg bg-white px-4 py-2 text-sm text-slate-900">
              Logout
            </button>
          </form>
        </header>

        <p className="rounded-xl bg-blue-50 p-4 text-sm text-blue-900">
          {questionsResult.data.length} soal pending dari contributor ini. Review setiap soal
          sebelum menyetujui atau menolaknya.
        </p>

        {!questionsResult.data.length ? (
          <div className="rounded-xl bg-white p-8 text-center text-slate-500">
            Tidak ada soal pending dari contributor ini.
          </div>
        ) : (
          questionsResult.data.map((question) => {
            const category = Array.isArray(question.categories)
              ? question.categories[0]
              : question.categories;
            const options = Array.isArray(question.question_options)
              ? [...question.question_options].sort((a, b) => a.urutan - b.urutan)
              : [];
            const isTkp = category?.code === 'TKP';
            return (
              <article key={question.id} className="rounded-xl bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase text-blue-600">
                      {category?.code ?? 'Kategori'} · {question.subcategory ?? 'Umum'}
                    </p>
                    <h2 className="mt-2 text-xl font-bold text-slate-900">{question.pertanyaan}</h2>
                  </div>
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                    Pending review
                  </span>
                </div>
                {question.konteks && (
                  <div className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-700">
                    <strong>Konteks:</strong> {question.konteks}
                  </div>
                )}
                {question.image_url && (
                  <img
                    src={question.image_url}
                    alt={question.image_alt_text ?? 'Gambar soal'}
                    className="mt-4 max-h-72 w-full rounded-lg border object-contain"
                  />
                )}
                {question.question_images?.length > 0 && (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {[...question.question_images]
                      .sort((a, b) => a.urutan - b.urutan)
                      .map((image) => (
                        <img
                          key={image.id}
                          src={image.image_url}
                          alt={image.label ?? 'Gambar soal'}
                          className="max-h-56 w-full rounded-lg border object-contain"
                        />
                      ))}
                  </div>
                )}
                <div className="mt-5 space-y-2">
                  {options.map((option) => (
                    <div
                      key={option.id}
                      className={`flex items-start justify-between gap-3 rounded-lg border p-3 text-sm ${
                        isTkp
                          ? scoreClasses[option.skor ?? 0] ?? 'border-slate-200 bg-slate-50'
                          : option.is_kunci_jawaban
                            ? 'border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500'
                            : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <span>
                        <strong>{option.label}. </strong>
                        {option.teks}
                        {isTkp && option.indikator_kualitas && (
                          <span className="ml-2 text-xs opacity-80">({option.indikator_kualitas})</span>
                        )}
                      </span>
                      {isTkp && option.skor != null ? (
                        <strong className="shrink-0 rounded-full bg-white/70 px-2 py-1 text-xs">
                          Skor {option.skor}
                        </strong>
                      ) : option.is_kunci_jawaban ? (
                        <strong className="shrink-0 rounded-full bg-emerald-600 px-2 py-1 text-xs text-white">
                          Kunci jawaban
                        </strong>
                      ) : null}
                    </div>
                  ))}
                </div>
                {question.pembahasan && (
                  <p className="mt-4 border-t pt-4 text-sm text-slate-600">
                    <strong>Pembahasan:</strong> {question.pembahasan}
                  </p>
                )}
                <div className="mt-6 flex flex-wrap gap-2 border-t pt-4">
                  <form action={approveQuestion}>
                    <input type="hidden" name="questionId" value={question.id} />
                    <button className="rounded-lg bg-emerald-600 px-4 py-2 text-sm text-white" type="submit">
                      Approve
                    </button>
                  </form>
                  <form action={rejectQuestion} className="flex flex-1 gap-2">
                    <input type="hidden" name="questionId" value={question.id} />
                    <input
                      required
                      name="rejectionReason"
                      placeholder="Alasan reject"
                      className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm"
                    />
                    <button className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white" type="submit">
                      Reject
                    </button>
                  </form>
                </div>
              </article>
            );
          })
        )}
      </div>
    </main>
  );
}

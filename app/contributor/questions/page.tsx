import Link from 'next/link';
import { redirect } from 'next/navigation';

import { logout } from '@/app/actions';
import ContributorQuestionSubmitList from '@/components/ContributorQuestionSubmitList';
import { createClient } from '@/lib/supabase/server';

type ContributorQuestionsPageProps = {
  searchParams: Promise<{ saved?: string; submitted?: string }>;
};

export default async function ContributorQuestionsPage({ searchParams }: ContributorQuestionsPageProps) {
  const { saved, submitted } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: approvedApplication } = await supabase
    .from('contributor_applications')
    .select('id')
    .eq('user_id', user.id)
    .eq('status', 'approved')
    .maybeSingle();

  if (!approvedApplication) {
    redirect('/contributor/apply');
  }

  const { data: questions, error } = await supabase
    .from('questions')
    .select('id, pertanyaan, subcategory, status, submitted_at, rejection_reason, categories(code, name)')
    .eq('contributor_id', user.id)
    .order('updated_at', { ascending: false })
    .range(0, 199);

  if (error) {
    throw new Error(`Gagal memuat soal: ${error.message}`);
  }

  return (
    <main className="min-h-screen bg-slate-100 px-6 py-10">
      <div className="mx-auto max-w-3xl rounded-2xl bg-white p-8 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-blue-600">Contributor</p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">Soal saya</h1>
            <p className="mt-1 text-sm text-slate-600">
              Tambah soal sebagai draft, pilih yang siap, lalu ajukan untuk direview superuser.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/contributor/questions/new" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white">
              Tambah soal
            </Link>
            <Link href="/contributor/questions/import" className="rounded-lg border px-4 py-2 text-sm">
              Import CSV
            </Link>
            <Link href="/contributor/access" className="rounded-lg border px-4 py-2 text-sm">
              Kelola akses
            </Link>
            <form action={logout}>
              <button type="submit" className="rounded-lg border px-4 py-2 text-sm">Logout</button>
            </form>
          </div>
        </div>

        {saved === '1' && (
          <p className="mt-6 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
            Soal tersimpan sebagai draft. Centang soal di bawah lalu klik “Ajukan untuk review”.
          </p>
        )}
        {submitted === '1' && (
          <p className="mt-6 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
            Soal berhasil diajukan dan menunggu review superuser.
          </p>
        )}

        <div className="mt-6">
          <ContributorQuestionSubmitList questions={questions ?? []} />
        </div>
      </div>
    </main>
  );
}

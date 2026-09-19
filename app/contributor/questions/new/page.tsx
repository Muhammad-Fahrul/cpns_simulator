import Link from 'next/link';
import { redirect } from 'next/navigation';

import ContributorQuestionForm from '@/components/ContributorQuestionForm';
import { logout } from '@/app/actions';
import { createClient } from '@/lib/supabase/server';

type NewQuestionPageProps = {
  searchParams: Promise<{ submitted?: string }>;
};

export default async function NewContributorQuestionPage({
  searchParams,
}: NewQuestionPageProps) {
  const { submitted } = await searchParams;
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

  const { data: categories, error } = await supabase
    .from('categories')
    .select('id, code, name')
    .order('code');

  if (error) {
    throw new Error(`Gagal memuat kategori: ${error.message}`);
  }

  return (
    <main className="min-h-screen bg-slate-100 px-6 py-10">
      <div className="mx-auto max-w-2xl rounded-2xl bg-white p-8 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-blue-600">Contributor</p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">Submit soal baru</h1>
          </div>
          <div className="flex gap-2">
            <Link href="/contributor/questions" className="rounded-lg border px-4 py-2 text-sm">
              Daftar soal
            </Link>
            <Link href="/contributor/access" className="rounded-lg border px-4 py-2 text-sm">
              Kelola akses
            </Link>
            <form action={logout}><button type="submit" className="rounded-lg border px-4 py-2 text-sm">Logout</button></form>
          </div>
        </div>
        {submitted === '1' && (
          <p className="mt-6 rounded-lg bg-emerald-50 p-4 text-emerald-800">
            Soal berhasil disimpan sebagai draft. <Link href="/contributor/questions" className="font-semibold underline">Pilih soal untuk diajukan</Link> ke review superuser.
          </p>
        )}
        <ContributorQuestionForm categories={categories} />
      </div>
    </main>
  );
}

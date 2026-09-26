import Link from 'next/link';
import { redirect } from 'next/navigation';

import ContributorQuestionForm from '@/components/ContributorQuestionForm';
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
    <div className="space-y-6">
      <div>
        <h1 className="text-[18px] font-bold leading-tight text-ink">Tambah soal</h1>
        <p className="mt-2 max-w-[60ch] text-base text-ink-muted">
          Soal tersimpan sebagai draft. Pilih soal di daftar soal untuk diajukan ke review.
        </p>
      </div>
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-5">
        {submitted === '1' && (
          <p className="rounded-lg bg-emerald-50 p-4 text-emerald-800">
            Soal berhasil disimpan sebagai draft. <Link href="/contributor/questions" className="font-semibold underline">Pilih soal untuk diajukan</Link> ke review superuser.
          </p>
        )}
        <ContributorQuestionForm categories={categories} />
      </div>
    </div>
  );
}

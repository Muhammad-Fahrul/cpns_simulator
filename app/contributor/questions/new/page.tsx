import Link from 'next/link';
import { redirect } from 'next/navigation';

import { logout, submitContributorQuestion } from '@/app/actions';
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
            <Link href="/contributor/access" className="rounded-lg border px-4 py-2 text-sm">
              Kelola akses
            </Link>
            <form action={logout}><button type="submit" className="rounded-lg border px-4 py-2 text-sm">Logout</button></form>
          </div>
        </div>
        {submitted === '1' && (
          <p className="mt-6 rounded-lg bg-emerald-50 p-4 text-emerald-800">
            Soal berhasil dikirim dan menunggu review superuser.
          </p>
        )}
        <form action={submitContributorQuestion} className="mt-8 space-y-5">
          <label className="block">
            <span className="text-sm font-medium">Kategori</span>
            <select required name="category_id" className="mt-1 w-full rounded-lg border p-3" defaultValue="">
              <option value="" disabled>Pilih kategori</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.code} - {category.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium">Pertanyaan</span>
            <textarea required name="pertanyaan" rows={4} className="mt-1 w-full rounded-lg border p-3" />
          </label>
          {['a', 'b', 'c', 'd', 'e'].map((option) => (
            <label key={option} className="block">
              <span className="text-sm font-medium">Pilihan {option.toUpperCase()}</span>
              <input required name={`option_${option}`} className="mt-1 w-full rounded-lg border p-3" />
            </label>
          ))}
          <label className="block">
            <span className="text-sm font-medium">Kunci jawaban</span>
            <select required name="kunci_jawaban" defaultValue="" className="mt-1 w-full rounded-lg border p-3">
              <option value="" disabled>Pilih kunci</option>
              {['A', 'B', 'C', 'D', 'E'].map((option) => <option key={option}>{option}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium">Pembahasan (opsional)</span>
            <textarea name="pembahasan" rows={4} className="mt-1 w-full rounded-lg border p-3" />
          </label>
          <button type="submit" className="w-full rounded-lg bg-blue-600 px-5 py-3 font-medium text-white">
            Kirim untuk review
          </button>
        </form>
      </div>
    </main>
  );
}

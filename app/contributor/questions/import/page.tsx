import Link from 'next/link';
import { redirect } from 'next/navigation';

import BulkImportForm from '@/components/BulkImportForm';
import FiguralBulkImportForm from '@/components/FiguralBulkImportForm';
import { createClient } from '@/lib/supabase/server';

export default async function ContributorBulkImportPage() {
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
        <p className="text-sm font-semibold text-blue-600">Contributor</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">Import soal via CSV</h1>
        <p className="mt-1 text-sm text-slate-600">
          Maksimal 100 soal per file. Hasil tersimpan sebagai draft, lalu ajukan untuk direview.
        </p>
        <div className="mt-4 flex gap-2">
          <Link href="/contributor/questions" className="rounded-lg border px-4 py-2 text-sm">
            Daftar soal
          </Link>
          <Link href="/contributor/questions/new" className="rounded-lg border px-4 py-2 text-sm">
            Tambah satuan
          </Link>
        </div>
        <BulkImportForm categories={categories ?? []} />
        <hr className="my-8 border-slate-200" />
        <h2 className="text-2xl font-bold text-slate-900">Bulk Figural (CSV + ZIP)</h2>
        <p className="mt-1 text-sm text-slate-600">
          Khusus TIU subkategori Figural: CSV metadata + ZIP berisi 1 gambar stimulus + 5 gambar
          opsi per soal.
        </p>
        <FiguralBulkImportForm categories={categories ?? []} />
      </div>
    </main>
  );
}

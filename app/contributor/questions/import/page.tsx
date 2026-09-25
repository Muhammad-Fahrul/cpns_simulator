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
    <main className="bg-canvas px-6 py-10">
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-8">
        <h1 className="text-[40px] font-bold leading-tight text-ink">Import soal</h1>
        <p className="mt-2 max-w-[60ch] text-base text-ink-muted">
          Maksimal 100 soal per file. Hasil tersimpan sebagai draft, lalu ajukan untuk direview.
        </p>
        <BulkImportForm categories={categories ?? []} />
        <hr className="my-8 border-slate-200" />
        <h2 className="text-[28px] font-bold leading-tight text-ink">Bulk Figural (CSV + ZIP)</h2>
        <p className="mt-2 max-w-[60ch] text-base text-ink-muted">
          Khusus TIU subkategori Figural: CSV metadata + ZIP berisi 1 gambar stimulus + 5 gambar
          opsi per soal.
        </p>
        <FiguralBulkImportForm categories={categories ?? []} />
      </div>
    </main>
  );
}

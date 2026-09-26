import Link from 'next/link';

import BulkImportForm from '@/components/BulkImportForm';
import FiguralBulkImportForm from '@/components/FiguralBulkImportForm';
import { createClient } from '@/lib/supabase/server';
import { isSuperuser } from '@/lib/auth/roles';
import { redirect } from 'next/navigation';

export default async function AdminBulkImportPage() {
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

  if (profileError || !isSuperuser(profile?.role)) {
    redirect('/');
  }

  const { data: categories, error } = await supabase
    .from('categories')
    .select('id, code, name')
    .order('code');

  if (error) {
    throw new Error(`Gagal memuat kategori: ${error.message}`);
  }

  return (
    <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-6">
      <h1 className="text-[18px] font-bold leading-tight text-ink">Import soal via CSV</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Maksimal 100 soal per file. Hasil tersimpan sebagai draft milik Anda, lalu selesaikan lewat
        review seperti biasa.
      </p>
      <div className="mt-4">
        <Link href="/admin/review" className="rounded-lg border px-4 py-2 text-sm">
          Kembali ke antrean review
        </Link>
      </div>
      <BulkImportForm categories={categories ?? []} />
      <hr className="my-8 border-slate-200" />
      <h2 className="text-[18px] font-bold text-ink">Bulk Figural (CSV + ZIP)</h2>
      <p className="mt-1 text-sm text-ink-muted">
        Khusus TIU subkategori Figural: CSV metadata + ZIP berisi 1 gambar stimulus + 5 gambar
        opsi per soal.
      </p>
      <FiguralBulkImportForm categories={categories ?? []} />
    </div>
  );
}

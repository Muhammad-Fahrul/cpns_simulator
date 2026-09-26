import BulkImportForm from '@/components/BulkImportForm';
import FiguralBulkImportForm from '@/components/FiguralBulkImportForm';
import TabLink from '@/components/TabLink';
import { createClient } from '@/lib/supabase/server';
import { isSuperuser } from '@/lib/auth/roles';
import { redirect } from 'next/navigation';

type AdminImportPageProps = {
  searchParams: Promise<{ tipe?: string }>;
};

export default async function AdminBulkImportPage({ searchParams }: AdminImportPageProps) {
  const { tipe } = await searchParams;
  const activeTab = tipe === 'figural' ? 'figural' : 'teks';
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
    <div className="space-y-6">
      <div>
        <h1 className="text-[18px] font-bold leading-tight text-ink">Import soal</h1>
        <p className="mt-2 max-w-[60ch] text-base text-ink-muted">
          {activeTab === 'figural'
            ? 'Khusus TIU subkategori Figural: CSV metadata dan ZIP berisi 1 gambar stimulus dan 5 gambar opsi per soal.'
            : 'Maksimal 100 soal per file. Hasil tersimpan sebagai draft milik Anda.'}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <TabLink basePath="/admin/import" param="tipe" value="teks" label="Teks" active={activeTab === 'teks'} />
          <TabLink basePath="/admin/import" param="tipe" value="figural" label="Figural" active={activeTab === 'figural'} />
        </div>
      </div>
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-5">
        {activeTab === 'figural' ? (
          <FiguralBulkImportForm categories={categories ?? []} />
        ) : (
          <BulkImportForm categories={categories ?? []} />
        )}
      </div>
    </div>
  );
}

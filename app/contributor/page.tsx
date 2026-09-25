import Link from 'next/link';
import { redirect } from 'next/navigation';

import { StatCard } from '@/components/admin/StatCard';
import {
  StatIconAttempts,
  StatIconInbox,
  StatIconQuestions,
  StatIconUsers,
} from '@/components/admin/StatIcons';
import { createClient } from '@/lib/supabase/server';

const CATEGORY_ORDER = ['TWK', 'TIU', 'TKP'];

export default async function ContributorDashboardPage() {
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
    .select('id, pertanyaan, status, updated_at, categories(code)')
    .eq('contributor_id', user.id)
    .order('updated_at', { ascending: false })
    .range(0, 999);

  if (error) {
    throw new Error(`Gagal memuat dashboard kontributor: ${error.message}`);
  }

  const list = questions ?? [];
  const countByStatus = (status: string) => list.filter((q) => q.status === status).length;
  const draftCount = countByStatus('draft');
  const pendingCount = countByStatus('pending_review');
  const approvedCount = countByStatus('approved');

  const byCategory = CATEGORY_ORDER.map((code) => ({
    code,
    total: list.filter((q) => {
      const categories: unknown = q.categories;
      const categoryCode = Array.isArray(categories)
        ? (categories[0] as { code?: string } | undefined)?.code
        : (categories as { code?: string } | null | undefined)?.code;
      return categoryCode === code;
    }).length,
  }));
  const recent = list.slice(0, 5);

  return (
    <div className="space-y-6">
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total soal" value={list.length} icon={<StatIconQuestions />} href="/contributor/questions" />
        <StatCard
          title="Draft"
          value={draftCount}
          description="Siap dipilih untuk diajukan"
          icon={<StatIconAttempts />}
          href="/contributor/questions"
        />
        <StatCard
          title="Menunggu review"
          value={pendingCount}
          description="Sedang dinilai superuser"
          icon={<StatIconInbox />}
          href="/contributor/questions"
        />
        <StatCard
          title="Approved"
          value={approvedCount}
          description="Tayang di cluster latihan"
          icon={<StatIconUsers />}
          href="/contributor/questions"
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-[28px] font-bold leading-tight text-ink">Soal per kategori</h2>
          <div className="mt-4 space-y-3">
            {byCategory.map((item) => (
              <div key={item.code} className="flex items-center justify-between gap-3">
                <p className="text-base font-semibold text-ink">{item.code}</p>
                <p className="text-[28px] font-bold leading-none text-ink">{item.total}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <h2 className="text-[28px] font-bold leading-tight text-ink">Terbaru diubah</h2>
          <div className="mt-4 space-y-2">
            {recent.map((item) => (
              <Link
                key={item.id}
                href="/contributor/questions"
                className="block rounded-lg border border-slate-200 p-3 transition hover:border-slate-300"
              >
                <p className="truncate text-sm font-medium text-ink">
                  {item.pertanyaan ?? '(tanpa teks)'}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  {item.status === 'draft'
                    ? 'Draft'
                    : item.status === 'pending_review'
                      ? 'Menunggu review'
                      : item.status === 'approved'
                        ? 'Approved'
                        : 'Rejected'}
                  , diubah {new Date(item.updated_at).toLocaleString('id-ID')}
                </p>
              </Link>
            ))}
            {recent.length === 0 && (
              <p className="text-sm text-ink-muted">Belum ada soal. Mulai dari Tambah soal.</p>
            )}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/contributor/questions/new"
              className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-white"
            >
              Tambah soal →
            </Link>
            <Link
              href="/contributor/questions/import"
              className="rounded-full border border-ink bg-white px-4 py-2 text-sm font-medium text-ink"
            >
              Import soal
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

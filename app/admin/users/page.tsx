import Link from 'next/link';
import { redirect } from 'next/navigation';

import { UserTable, type AdminUserRow } from '@/components/admin/users/UserTable';
import { UserTablePagination } from '@/components/admin/users/UserTablePagination';
import { UserTableToolbar } from '@/components/admin/users/UserTableToolbar';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { SectionTitle } from '@/components/ui/SectionTitle';
import {
  parseUserTableParams,
  userTableOffset,
  userTablePageCount,
} from '@/lib/admin/user-table-params';
import { createClient } from '@/lib/supabase/server';

type AdminUsersPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type AdminUserStatsRow = AdminUserRow & { total: number | string };

export default async function AdminUsersPage({ searchParams }: AdminUsersPageProps) {
  const params = parseUserTableParams(await searchParams);
  const supabase = await createClient();

  const { data, error } = await supabase.rpc('admin_user_stats', {
    p_search: params.search,
    p_sort: params.sort,
    p_limit: params.pageSize,
    p_offset: userTableOffset(params.page, params.pageSize),
  });

  if (error) {
    throw new Error(`Gagal memuat data user: ${error.message}`);
  }

  const rows = (data ?? []) as AdminUserStatsRow[];
  const total = Number(rows[0]?.total ?? 0);
  const pageCount = userTablePageCount(total, params.pageSize);

  if (params.page > pageCount && total > 0) {
    const target = new URLSearchParams();
    if (params.search) {
      target.set('q', params.search);
    }
    if (params.sort !== 'created_at') {
      target.set('sort', params.sort);
    }
    if (pageCount > 1) {
      target.set('page', String(pageCount));
    }
    const query = target.toString();
    redirect(query ? `/admin/users?${query}` : '/admin/users');
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin" className="text-sm font-medium text-blue-700 hover:underline">
          ← Kembali ke dashboard
        </Link>
        <div className="mt-3">
          <SectionTitle
            title="Monitoring user"
            description={
              total > 0
                ? `${total} user terdaftar · aktivitas terbaru per user.`
                : 'Aktivitas terbaru per user.'
            }
          />
        </div>
      </div>

      <Card>
        <UserTableToolbar search={params.search} sort={params.sort} />
      </Card>

      {rows.length === 0 ? (
        <EmptyState
          title="Tidak ada user yang cocok."
          description={
            params.search
              ? `Tidak ditemukan user untuk "${params.search}". Coba kata kunci lain.`
              : 'Belum ada user terdaftar.'
          }
        >
          {params.search && (
            <Link
              href="/admin/users"
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700"
            >
              Reset pencarian
            </Link>
          )}
        </EmptyState>
      ) : (
        <Card className="space-y-5">
          <UserTable users={rows} />
          <UserTablePagination
            page={params.page}
            pageCount={pageCount}
            search={params.search}
            sort={params.sort}
          />
        </Card>
      )}
    </div>
  );
}

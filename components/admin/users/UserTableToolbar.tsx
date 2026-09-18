import Link from 'next/link';

import { buttonClasses } from '@/components/ui/Button';
import { USER_TABLE_SORTS, type UserTableSort } from '@/lib/admin/user-table-params';

const SORT_LABELS: Record<UserTableSort, string> = {
  created_at: 'Daftar terbaru',
  attempts: 'Attempt terbanyak',
  avg_score: 'Rata-rata tertinggi',
  latest_activity: 'Aktivitas terakhir',
};

export function UserTableToolbar({
  search,
  sort,
}: {
  search: string;
  sort: UserTableSort;
}) {
  const isFiltered = search !== '' || sort !== 'created_at';

  return (
    <form
      method="get"
      action="/admin/users"
      className="flex flex-col gap-2 sm:flex-row"
      role="search"
      aria-label="Cari dan urutkan user"
    >
      <label className="sr-only" htmlFor="user-search">
        Cari nama atau email
      </label>
      <input
        id="user-search"
        name="q"
        type="search"
        defaultValue={search}
        placeholder="Cari nama atau email…"
        maxLength={120}
        className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-accent focus:outline-none"
      />
      <label className="sr-only" htmlFor="user-sort">
        Urutkan
      </label>
      <select
        id="user-sort"
        name="sort"
        defaultValue={sort}
        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-accent focus:outline-none"
      >
        {USER_TABLE_SORTS.map((value) => (
          <option key={value} value={value}>
            {SORT_LABELS[value]}
          </option>
        ))}
      </select>
      <div className="flex gap-2">
        <button type="submit" className={buttonClasses('primary', 'md')}>
          Terapkan
        </button>
        {isFiltered && (
          <Link href="/admin/users" className={buttonClasses('secondary', 'md')}>
            Reset
          </Link>
        )}
      </div>
    </form>
  );
}

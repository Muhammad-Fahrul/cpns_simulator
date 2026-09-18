import Link from 'next/link';

import type { UserTableSort } from '@/lib/admin/user-table-params';

function pageHref(page: number, search: string, sort: UserTableSort): string {
  const params = new URLSearchParams();
  if (search) {
    params.set('q', search);
  }
  if (sort !== 'created_at') {
    params.set('sort', sort);
  }
  if (page > 1) {
    params.set('page', String(page));
  }
  const query = params.toString();
  return query ? `/admin/users?${query}` : '/admin/users';
}

function visiblePages(page: number, pageCount: number): number[] {
  const start = Math.max(1, Math.min(page - 2, pageCount - 4));
  const end = Math.min(pageCount, start + 4);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

export function UserTablePagination({
  page,
  pageCount,
  search,
  sort,
}: {
  page: number;
  pageCount: number;
  search: string;
  sort: UserTableSort;
}) {
  const linkClasses =
    'rounded-lg px-3 py-1.5 text-sm font-medium ring-1 ring-inset ring-slate-300 transition hover:bg-slate-50';

  return (
    <nav aria-label="Navigasi halaman user" className="flex flex-wrap items-center gap-2">
      {page > 1 ? (
        <Link href={pageHref(page - 1, search, sort)} className={linkClasses} aria-label="Halaman sebelumnya">
          ← Sebelumnya
        </Link>
      ) : (
        <span aria-hidden className={`${linkClasses} cursor-not-allowed opacity-50`}>
          ← Sebelumnya
        </span>
      )}

      {visiblePages(page, pageCount).map((pageNumber) =>
        pageNumber === page ? (
          <span
            key={pageNumber}
            aria-current="page"
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white"
          >
            {pageNumber}
          </span>
        ) : (
          <Link
            key={pageNumber}
            href={pageHref(pageNumber, search, sort)}
            className={linkClasses}
            aria-label={`Halaman ${pageNumber}`}
          >
            {pageNumber}
          </Link>
        ),
      )}

      {page < pageCount ? (
        <Link href={pageHref(page + 1, search, sort)} className={linkClasses} aria-label="Halaman berikutnya">
          Berikutnya →
        </Link>
      ) : (
        <span aria-hidden className={`${linkClasses} cursor-not-allowed opacity-50`}>
          Berikutnya →
        </span>
      )}

      <p className="ml-auto text-sm text-slate-500">
        Halaman {page} dari {pageCount}
      </p>
    </nav>
  );
}

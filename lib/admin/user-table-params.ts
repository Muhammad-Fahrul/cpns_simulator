export const USER_TABLE_SORTS = [
  'created_at',
  'attempts',
  'avg_score',
  'latest_activity',
] as const;

export type UserTableSort = (typeof USER_TABLE_SORTS)[number];

export type UserTableParams = {
  search: string;
  sort: UserTableSort;
  page: number;
  pageSize: number;
};

export const USER_TABLE_PAGE_SIZE = 25;
const MAX_SEARCH_LENGTH = 120;

function firstValue(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

/**
 * Parse & validasi query string tabel monitoring user.
 * Input tidak tepercaya (URL) selalu dinormalisasi ke nilai aman.
 */
export function parseUserTableParams(
  searchParams: Record<string, string | string[] | undefined>,
): UserTableParams {
  const rawSearch = firstValue(searchParams.q).trim().slice(0, MAX_SEARCH_LENGTH);
  const rawSort = firstValue(searchParams.sort);
  const sort: UserTableSort = (
    USER_TABLE_SORTS as readonly string[]
  ).includes(rawSort)
    ? (rawSort as UserTableSort)
    : 'created_at';

  const rawPage = Number.parseInt(firstValue(searchParams.page), 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  return { search: rawSearch, sort, page, pageSize: USER_TABLE_PAGE_SIZE };
}

/** Offset SQL dari halaman 1-based. */
export function userTableOffset(page: number, pageSize: number): number {
  return (Math.max(1, page) - 1) * pageSize;
}

/** Jumlah halaman dari total baris; minimal 1 agar UI konsisten saat kosong. */
export function userTablePageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(Math.max(0, total) / pageSize));
}

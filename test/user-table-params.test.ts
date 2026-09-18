import {
  USER_TABLE_PAGE_SIZE,
  parseUserTableParams,
  userTableOffset,
  userTablePageCount,
} from '@/lib/admin/user-table-params';

describe('parseUserTableParams', () => {
  it('returns defaults for empty params', () => {
    expect(parseUserTableParams({})).toEqual({
      search: '',
      sort: 'created_at',
      page: 1,
      pageSize: USER_TABLE_PAGE_SIZE,
    });
  });

  it('parses valid search, sort, and page', () => {
    expect(parseUserTableParams({ q: 'budi', sort: 'avg_score', page: '3' })).toEqual({
      search: 'budi',
      sort: 'avg_score',
      page: 3,
      pageSize: USER_TABLE_PAGE_SIZE,
    });
  });

  it('falls back to created_at for unknown sort values', () => {
    expect(parseUserTableParams({ sort: 'email; DROP TABLE profiles' }).sort).toBe(
      'created_at',
    );
  });

  it('clamps invalid page numbers to 1', () => {
    expect(parseUserTableParams({ page: '0' }).page).toBe(1);
    expect(parseUserTableParams({ page: '-5' }).page).toBe(1);
    expect(parseUserTableParams({ page: 'abc' }).page).toBe(1);
    expect(parseUserTableParams({ page: '' }).page).toBe(1);
  });

  it('trims search and caps its length', () => {
    expect(parseUserTableParams({ q: '  budi  ' }).search).toBe('budi');
    expect(parseUserTableParams({ q: 'x'.repeat(500) }).search).toHaveLength(120);
  });

  it('takes the first value when a param repeats', () => {
    expect(parseUserTableParams({ q: ['a', 'b'], page: ['2', '3'] })).toMatchObject({
      search: 'a',
      page: 2,
    });
  });
});

describe('userTableOffset', () => {
  it('computes zero-based offsets from 1-based pages', () => {
    expect(userTableOffset(1, 25)).toBe(0);
    expect(userTableOffset(2, 25)).toBe(25);
    expect(userTableOffset(3, 25)).toBe(50);
  });

  it('clamps pages below 1 to the first page', () => {
    expect(userTableOffset(0, 25)).toBe(0);
  });
});

describe('userTablePageCount', () => {
  it('rounds up partial pages and keeps at least one page', () => {
    expect(userTablePageCount(0, 25)).toBe(1);
    expect(userTablePageCount(25, 25)).toBe(1);
    expect(userTablePageCount(26, 25)).toBe(2);
    expect(userTablePageCount(100, 25)).toBe(4);
  });
});

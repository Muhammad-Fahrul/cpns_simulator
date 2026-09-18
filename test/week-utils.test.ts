import { bucketByWeek, weekStart } from '@/lib/week-utils';

describe('weekStart', () => {
  it('returns Monday 00:00 for a mid-week date', () => {
    // Rabu, 17 Sep 2026 -> Senin, 14 Sep 2026
    const start = weekStart(new Date('2026-09-17T15:30:00+07:00'));
    expect(start.getDay()).toBe(1);
    expect(start.getDate()).toBe(14);
    expect(start.getMonth()).toBe(8);
    expect([start.getHours(), start.getMinutes()]).toEqual([0, 0]);
  });

  it('keeps Monday itself as the week start', () => {
    const start = weekStart(new Date('2026-09-14T23:59:00+07:00'));
    expect(start.getDay()).toBe(1);
    expect(start.getDate()).toBe(14);
  });

  it('treats Sunday as the end of the previous week', () => {
    const start = weekStart(new Date('2026-09-20T10:00:00+07:00'));
    expect(start.getDay()).toBe(1);
    expect(start.getDate()).toBe(14);
  });
});

describe('bucketByWeek', () => {
  it('groups timestamps by week, ordered chronologically', () => {
    const buckets = bucketByWeek([
      '2026-09-17T10:00:00+07:00',
      '2026-09-03T10:00:00+07:00',
      '2026-09-16T10:00:00+07:00',
      '2026-09-04T10:00:00+07:00',
    ]);

    expect(buckets).toHaveLength(2);
    expect(buckets[0]).toMatchObject({ key: '2026-08-31', count: 2 });
    expect(buckets[1]).toMatchObject({ key: '2026-09-14', count: 2 });
    expect(buckets[0].label).toContain('–');
  });

  it('does not collide across years', () => {
    const buckets = bucketByWeek([
      '2025-12-30T10:00:00+07:00', // Selasa -> Senin 29 Des 2025
      '2026-01-05T10:00:00+07:00', // Senin -> Senin 5 Jan 2026
    ]);

    expect(buckets.map((bucket) => bucket.key)).toEqual(['2025-12-29', '2026-01-05']);
  });

  it('skips null, undefined, and invalid timestamps', () => {
    const buckets = bucketByWeek([null, undefined, 'bukan-tanggal', '2026-09-16T10:00:00+07:00']);

    expect(buckets).toHaveLength(1);
    expect(buckets[0].count).toBe(1);
  });

  it('returns the last N weeks when limit is set', () => {
    const buckets = bucketByWeek(
      [
        '2026-09-02T10:00:00+07:00',
        '2026-09-09T10:00:00+07:00',
        '2026-09-16T10:00:00+07:00',
      ],
      { limit: 2 },
    );

    expect(buckets.map((bucket) => bucket.key)).toEqual(['2026-09-07', '2026-09-14']);
  });

  it('returns an empty array for empty input', () => {
    expect(bucketByWeek([])).toEqual([]);
  });
});

export type WeekBucket = {
  /** Senin (awal minggu) dalam format YYYY-MM-DD — aman diurutkan lintas tahun. */
  key: string;
  /** Label ramah, mis. "12–18 Sep". */
  label: string;
  count: number;
};

const dayMonthFormatter = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
});

/** Senin 00:00 lokal untuk tanggal tertentu (Senin = awal minggu). */
export function weekStart(date: Date): Date {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const mondayOffset = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - mondayOffset);
  return start;
}

function toKey(start: Date): string {
  const year = start.getFullYear();
  const month = String(start.getMonth() + 1).padStart(2, '0');
  const day = String(start.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatLabel(start: Date): string {
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return `${dayMonthFormatter.format(start)}–${dayMonthFormatter.format(end)}`;
}

/**
 * Kelompokkan daftar timestamp ISO ke bucket mingguan (Senin–Minggu),
 * diurutkan kronologis. Entri null/undefined/invalid diabaikan.
 */
export function bucketByWeek(
  timestamps: Array<string | null | undefined>,
  options?: { limit?: number },
): WeekBucket[] {
  const counts = new Map<string, { label: string; count: number }>();

  timestamps.forEach((value) => {
    if (!value) {
      return;
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return;
    }
    const start = weekStart(date);
    const key = toKey(start);
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(key, { label: formatLabel(start), count: 1 });
    }
  });

  const sorted = [...counts.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, { label, count }]) => ({ key, label, count }));

  const limit = options?.limit;
  if (limit !== undefined && limit >= 0) {
    return sorted.slice(-limit);
  }
  return sorted;
}

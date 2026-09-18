import { EmptyState } from '@/components/ui/EmptyState';
import type { WeekBucket } from '@/lib/week-utils';

export function WeekBarChart({ data }: { data: WeekBucket[] }) {
  if (!data.length) {
    return <EmptyState title="Belum ada data." description="Data mingguan akan muncul di sini." />;
  }

  const max = Math.max(...data.map((item) => item.count), 1);

  return (
    <ul className="space-y-3" aria-label="Grafik batang mingguan">
      {data.map((item) => (
        <li key={item.key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-slate-600">{item.label}</span>
            <strong className="text-slate-900">{item.count}</strong>
          </div>
          <div
            className="mt-1 h-2 overflow-hidden rounded-full bg-blue-100"
            role="img"
            aria-label={`${item.label}: ${item.count}`}
          >
            <div
              className="h-full rounded-full bg-blue-600"
              style={{ width: `${Math.round((item.count / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

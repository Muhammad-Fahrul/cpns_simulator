import Link from 'next/link';
import type { ReactNode } from 'react';

import { Card } from '@/components/ui/Card';

export type StatTone = 'neutral' | 'info' | 'warning' | 'success';

const toneChipClasses: Record<StatTone, string> = {
  neutral: 'bg-slate-100 text-slate-700',
  info: 'bg-blue-100 text-blue-700',
  warning: 'bg-amber-100 text-amber-700',
  success: 'bg-emerald-100 text-emerald-700',
};

export function StatCard({
  title,
  value,
  description,
  icon,
  tone = 'neutral',
  href,
}: {
  title: string;
  value: ReactNode;
  description?: string;
  icon?: ReactNode;
  tone?: StatTone;
  href?: string;
}) {
  const content = (
    <Card className="p-5 transition hover:shadow">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        {icon && (
          <span
            aria-hidden
            className={`inline-flex shrink-0 items-center justify-center rounded-xl p-2 ${toneChipClasses[tone]}`}
          >
            {icon}
          </span>
        )}
      </div>
      <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
    </Card>
  );

  if (!href) {
    return content;
  }

  return (
    <Link href={href} aria-label={`${title}: lihat detail`} className="block">
      {content}
    </Link>
  );
}

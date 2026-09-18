import Link from 'next/link';
import type { ReactNode } from 'react';

import { Card } from '@/components/ui/Card';

export function StatCard({
  title,
  value,
  description,
  icon,
  href,
}: {
  title: string;
  value: ReactNode;
  description?: string;
  icon?: ReactNode;
  href?: string;
}) {
  const content = (
    <Card className="h-full p-4 transition-colors hover:border-slate-300">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-ink-muted">{title}</p>
        {icon && (
          <span
            aria-hidden
            className="inline-flex shrink-0 items-center justify-center rounded-xl bg-slate-100 p-2 text-ink"
          >
            {icon}
          </span>
        )}
      </div>
      <p className="mt-2 text-[28px] font-bold leading-none text-ink">{value}</p>
      {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
    </Card>
  );

  if (!href) {
    return content;
  }

  return (
    <Link href={href} aria-label={`${title}: lihat detail`} className="block h-full">
      {content}
    </Link>
  );
}

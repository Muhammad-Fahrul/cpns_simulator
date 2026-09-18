import Link from 'next/link';

export type ClusterQuestionRow = {
  id: string;
  pertanyaan: string | null;
  status: string | null;
  categories: { code: string | null } | { code: string | null }[] | null;
};

type ContributorClusterProps = {
  contributorId: string | null;
  contributorName: string;
  total: number;
  statusCounts: Record<string, number>;
  rows: ClusterQuestionRow[];
};

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'pending_review':
      return 'bg-amber-100 text-amber-800';
    case 'approved':
      return 'bg-emerald-100 text-emerald-800';
    case 'rejected':
      return 'bg-rose-100 text-rose-800';
    default:
      return 'bg-slate-100 text-slate-600';
  }
}

export function ContributorCluster({
  contributorId,
  contributorName,
  total,
  statusCounts,
  rows,
}: ContributorClusterProps) {
  return (
    <details className="group rounded-lg border border-slate-200 bg-white p-4">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <div>
          <h3 className="font-semibold text-slate-900">{contributorName}</h3>
          <p className="text-sm text-slate-500">{total} soal</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex flex-wrap justify-end gap-1 text-xs">
            {Object.entries(statusCounts).map(([status, count]) => (
              <span
                key={status}
                className={`rounded-full px-2 py-1 ${statusBadgeClass(status)}`}
              >
                {status}: {count}
              </span>
            ))}
          </div>
          <svg
            className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
              clipRule="evenodd"
            />
          </svg>
        </div>
      </summary>
      <div className="mt-3 space-y-2">
        {rows.map((question) => {
          const category = Array.isArray(question.categories)
            ? question.categories[0]
            : question.categories;
          return (
            <div key={question.id} className="rounded-md bg-slate-50 p-3 text-sm">
              <p className="font-medium text-slate-800">{question.pertanyaan}</p>
              <p className="mt-1 text-xs text-slate-500">
                {category?.code ?? 'Kategori'} · {question.status}
              </p>
            </div>
          );
        })}
        {contributorId && (
          <p className="pt-1 text-sm">
            <Link
              href={`/admin/review/${contributorId}`}
              className="font-semibold text-blue-700 hover:underline"
            >
              Lihat semua →
            </Link>
          </p>
        )}
      </div>
    </details>
  );
}

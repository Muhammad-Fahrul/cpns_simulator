type AccessStatusBadgeProps = {
  status?: string | null;
};

const statusStyles: Record<string, string> = {
  approved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  rejected: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  revoked: 'bg-rose-50 text-rose-700 ring-rose-600/20',
};

const statusLabels: Record<string, string> = {
  approved: 'Akses disetujui',
  pending: 'Menunggu persetujuan',
  rejected: 'Akses ditolak',
  revoked: 'Akses dicabut',
};

export default function AccessStatusBadge({ status }: AccessStatusBadgeProps) {
  if (!status) {
    return null;
  }

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
        statusStyles[status] ?? statusStyles.rejected
      }`}
    >
      {statusLabels[status] ?? status}
    </span>
  );
}
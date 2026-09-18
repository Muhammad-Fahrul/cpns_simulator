export type AdminUserRow = {
  id: string;
  nama: string;
  email: string;
  avatar_url: string | null;
  created_at: string;
  attempts: number;
  avg_score: number;
  top_category: string;
  latest_activity: string | null;
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return '?';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('id-ID');
}

function formatDateTime(value: string | null): string {
  return value ? new Date(value).toLocaleString('id-ID') : '-';
}

function UserCell({ user }: { user: AdminUserRow }) {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/10 text-sm font-bold text-accent"
      >
        {initials(user.nama)}
      </span>
      <div className="min-w-0">
        <p className="truncate font-semibold text-ink">{user.nama}</p>
        <p className="truncate text-sm text-ink-muted">{user.email}</p>
      </div>
    </div>
  );
}

export function UserTable({ users }: { users: AdminUserRow[] }) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b text-ink-muted">
              <th scope="col" className="p-3 font-medium">User</th>
              <th scope="col" className="p-3 font-medium">Daftar</th>
              <th scope="col" className="p-3 font-medium">Attempt</th>
              <th scope="col" className="p-3 font-medium">Rata-rata</th>
              <th scope="col" className="p-3 font-medium">Kategori favorit</th>
              <th scope="col" className="p-3 font-medium">Aktivitas terakhir</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b transition last:border-0 hover:bg-slate-50">
                <td className="p-3">
                  <UserCell user={user} />
                </td>
                <td className="p-3 text-slate-700">{formatDate(user.created_at)}</td>
                <td className="p-3 text-slate-700">{user.attempts}</td>
                <td className="p-3 text-slate-700">{Number(user.avg_score).toFixed(2)}</td>
                <td className="p-3 text-slate-700">{user.top_category}</td>
                <td className="p-3 text-slate-700">{formatDateTime(user.latest_activity)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-3 md:hidden">
        {users.map((user) => (
          <li key={user.id} className="rounded-xl border border-slate-200 p-4">
            <UserCell user={user} />
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div>
                <dt className="text-xs text-ink-muted">Attempt</dt>
                <dd className="font-semibold text-ink">{user.attempts}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Rata-rata</dt>
                <dd className="font-semibold text-ink">
                  {Number(user.avg_score).toFixed(2)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Favorit</dt>
                <dd className="font-semibold text-ink">{user.top_category}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-muted">Terakhir aktif</dt>
                <dd className="font-semibold text-ink">
                  {formatDateTime(user.latest_activity)}
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

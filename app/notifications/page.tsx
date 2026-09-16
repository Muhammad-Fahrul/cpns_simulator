import Link from 'next/link';
import { redirect } from 'next/navigation';

import { createClient } from '@/lib/supabase/server';

export default async function NotificationsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: notifications, error } = await supabase
    .from('notifications')
    .select('id, type, message, related_id, is_read, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Gagal memuat notifikasi: ${error.message}`);
  }

  return (
    <main className="min-h-screen bg-slate-100 px-6 py-10">
      <div className="mx-auto max-w-2xl rounded-2xl bg-white p-8 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-blue-600">
              CPNS Simulator
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">Notifikasi</h1>
          </div>
          <Link href="/" className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
            Beranda
          </Link>
        </div>
        <div className="mt-8 space-y-3">
          {notifications.map((notification) => (
            <article
              key={notification.id}
              className={`rounded-lg border p-4 ${
                notification.is_read ? 'bg-white' : 'border-blue-200 bg-blue-50'
              }`}
            >
              <p className="text-slate-800">{notification.message}</p>
              <p className="mt-2 text-xs text-slate-500">
                {new Date(notification.created_at).toLocaleString('id-ID')}
              </p>
            </article>
          ))}
          {!notifications.length && (
            <p className="text-center text-slate-500">Belum ada notifikasi.</p>
          )}
        </div>
      </div>
    </main>
  );
}

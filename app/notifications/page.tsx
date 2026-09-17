import Link from 'next/link';
import { redirect } from 'next/navigation';

import { markNotificationAsRead } from '@/app/actions';
import { getNotificationDestination } from '@/lib/notifications';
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
          {notifications.map((notification) => {
            const destination = getNotificationDestination(notification);
            return (
              <form key={notification.id} action={markNotificationAsRead}>
                <input type="hidden" name="notificationId" value={notification.id} />
                <input type="hidden" name="redirectTo" value={destination} />
                <button
                  type="submit"
                  className={`w-full rounded-lg border p-4 text-left ${
                    notification.is_read ? 'border-slate-200 bg-white' : 'border-blue-200 bg-blue-50'
                  }`}
                >
                  <p className="text-slate-800">{notification.message}</p>
                  <div className="mt-2 flex items-center justify-between gap-3 text-xs text-slate-500">
                    <span>{new Date(notification.created_at).toLocaleString('id-ID')}</span>
                    {!notification.is_read && <span className="rounded-full bg-blue-600 px-2 py-1 text-[10px] font-semibold text-white">Baru</span>}
                  </div>
                </button>
              </form>
            );
          })}
          {!notifications.length && (
            <p className="text-center text-slate-500">Belum ada notifikasi.</p>
          )}
        </div>
      </div>
    </main>
  );
}

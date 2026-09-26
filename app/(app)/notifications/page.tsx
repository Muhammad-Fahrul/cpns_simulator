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

  const list = notifications ?? [];
  const unreadCount = list.filter((item) => !item.is_read).length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-ink-muted">
          {list.length} notifikasi, {unreadCount} belum dibaca
        </p>
        <h1 className="mt-2 text-[18px] font-bold leading-tight text-ink">Notifikasi</h1>
      </div>
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-5">
        <div className="space-y-3">
          {list.map((notification) => {
            const destination = getNotificationDestination(notification);
            return (
              <form key={notification.id} action={markNotificationAsRead}>
                <input type="hidden" name="notificationId" value={notification.id} />
                <input type="hidden" name="redirectTo" value={destination} />
                <button
                  type="submit"
                  className={`w-full rounded-xl border p-4 text-left ${
                    notification.is_read
                      ? 'border-slate-200 bg-white'
                      : 'border-accent/30 bg-accent/10'
                  }`}
                >
                  <p className="text-base text-ink">{notification.message}</p>
                  <div className="mt-2 flex items-center justify-between gap-3 text-xs text-ink-muted">
                    <span>{new Date(notification.created_at).toLocaleString('id-ID')}</span>
                    {!notification.is_read && <span className="rounded-full bg-accent px-2 py-1 text-[10px] font-semibold text-white">Baru</span>}
                  </div>
                </button>
              </form>
            );
          })}
          {!list.length && (
            <p className="text-center text-sm text-ink-muted">Belum ada notifikasi.</p>
          )}
        </div>
      </div>
    </div>
  );
}

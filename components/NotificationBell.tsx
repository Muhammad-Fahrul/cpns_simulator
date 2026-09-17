'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { markNotificationAsRead } from '@/app/actions';
import { createClient } from '@/lib/supabase/client';
import { getNotificationDestination } from '@/lib/notifications';

type NotificationItem = {
  id: string;
  type: string;
  message: string;
  related_id: string | null;
  is_read: boolean;
  created_at: string;
};

export default function NotificationBell() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();

    async function loadNotifications() {
      const { data, error } = await supabase
        .from('notifications')
        .select('id, type, message, related_id, is_read, created_at')
        .order('created_at', { ascending: false })
        .limit(10);

      if (!error) {
        setNotifications(data ?? []);
      }

      setIsLoading(false);
    }

    loadNotifications();
    const intervalId = window.setInterval(loadNotifications, 15000);

    return () => window.clearInterval(intervalId);
  }, []);

  const unreadCount = notifications.filter((item) => !item.is_read).length;

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Notifikasi"
        onClick={() => setOpen((current) => !current)}
        className="relative inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white p-2 text-slate-700 transition hover:border-blue-400 hover:text-blue-700"
      >
        <span aria-hidden="true">🔔</span>
        {!isLoading && unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-20 mt-3 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-800">Notifikasi</p>
            <Link href="/notifications" className="text-xs font-medium text-blue-600 hover:underline">
              Lihat semua
            </Link>
          </div>

          <div className="max-h-80 space-y-2 overflow-y-auto">
            {notifications.length === 0 && (
              <p className="px-2 py-3 text-sm text-slate-500">Belum ada notifikasi.</p>
            )}

            {notifications.map((notification) => {
              const destination = getNotificationDestination(notification);
              return (
                <form key={notification.id} action={markNotificationAsRead} className="block">
                  <input type="hidden" name="notificationId" value={notification.id} />
                  <input type="hidden" name="redirectTo" value={destination} />
                  <button
                    type="submit"
                    className={`w-full rounded-lg border p-3 text-left transition ${
                      notification.is_read
                        ? 'border-slate-200 bg-white text-slate-600'
                        : 'border-blue-200 bg-blue-50 text-slate-800'
                    }`}
                  >
                    <p className="text-sm font-medium">{notification.message}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {new Date(notification.created_at).toLocaleString('id-ID')}
                    </p>
                  </button>
                </form>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

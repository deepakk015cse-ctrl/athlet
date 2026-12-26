import React from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';
import { EmptyState } from '../common/EmptyState';

export const NotificationsView: React.FC = () => {
  const {
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    setActiveView,
  } = useAthlix();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Notifications</h1>
          <p className="mt-1 text-xs text-slate-400">{unreadCount} unread</p>
        </div>

        {unreadCount > 0 && (
          <button
            onClick={markAllNotificationsRead}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer self-start sm:self-auto"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark All Read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications"
          description="Session reviews, assigned goals, and account updates appear here."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-[#0c1425] divide-y divide-slate-800/70">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`flex items-start justify-between gap-4 p-4 transition-colors ${
                n.read ? 'opacity-70' : 'bg-emerald-500/[0.03]'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {!n.read && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" />}
                  <span className="text-sm font-medium text-white">{n.title}</span>
                </div>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">{n.message}</p>
                <div className="mt-1.5 text-[11px] font-mono text-slate-500">
                  {new Date(n.createdAt).toLocaleString()}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {n.actionView && (
                  <button
                    onClick={() => {
                      markNotificationRead(n.id);
                      setActiveView(n.actionView!);
                    }}
                    className="text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                  >
                    Open
                  </button>
                )}
                {!n.read && (
                  <button
                    onClick={() => markNotificationRead(n.id)}
                    className="text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    Dismiss
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

import { useEffect, useState, useCallback } from 'react';
import {
  Bell,
  CheckCheck,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Info,
  Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../lib/format';

const SEVERITY_ICON = {
  success: { icon: CheckCircle2, cls: 'bg-emerald-50 text-emerald-600' },
  warning: { icon: AlertTriangle, cls: 'bg-amber-50 text-amber-600' },
  error: { icon: XCircle, cls: 'bg-rose-50 text-rose-600' },
  info: { icon: Info, cls: 'bg-brand-50 text-brand-600' },
};

export default function NotificationsPage() {
  const { setUnreadCount } = useAuth();
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/notifications', {
        params: { unreadOnly: filter === 'unread' ? 'true' : 'false' },
      });
      setItems(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } finally {
      setLoading(false);
    }
  }, [filter, setUnreadCount]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id) => {
    const { data } = await api.patch(`/notifications/${id}/read`);
    setItems((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    setUnreadCount(data.unreadCount);
  };

  const markAllRead = async () => {
    await api.patch('/notifications/read-all');
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    toast.success('All notifications marked as read');
  };

  const remove = async (id) => {
    const { data } = await api.delete(`/notifications/${id}`);
    setItems((prev) => prev.filter((n) => n._id !== id));
    setUnreadCount(data.unreadCount);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-fadeIn">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
            Activity & Security Alerts
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy-900">
            Notifications
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            {['all', 'unread'].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                  filter === f ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <button onClick={markAllRead} className="btn-secondary py-2 text-xs">
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </button>
        </div>
      </div>

      <div className="card divide-y divide-slate-100 overflow-hidden">
        {loading ? (
          <div className="py-16 text-center">
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-brand-600" />
          </div>
        ) : items.length === 0 ? (
          <div className="py-14 text-center text-sm text-slate-400">
            <Bell className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            No notifications to display.
          </div>
        ) : (
          items.map((n) => {
            const sev = SEVERITY_ICON[n.severity] || SEVERITY_ICON.info;
            const Icon = sev.icon;
            return (
              <div
                key={n._id}
                className={`flex items-start gap-4 p-4 sm:p-5 transition ${
                  n.isRead ? 'bg-white' : 'bg-brand-50/40'
                }`}
              >
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${sev.cls}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-navy-900">{n.title}</h3>
                    {!n.isRead && (
                      <span className="h-2 w-2 rounded-full bg-brand-600" />
                    )}
                  </div>
                  <p className="mt-0.5 text-sm text-slate-600">{n.message}</p>
                  <div className="mt-1.5 flex items-center gap-3 text-[11px] text-slate-400">
                    <span>{formatDateTime(n.createdAt)}</span>
                    {n.relatedTransactionId && (
                      <span className="font-mono text-slate-500">Ref: {n.relatedTransactionId}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {!n.isRead && (
                    <button
                      onClick={() => markRead(n._id)}
                      className="rounded-lg px-2 py-1 text-[11px] font-semibold text-brand-600 hover:bg-brand-50"
                    >
                      Read
                    </button>
                  )}
                  <button
                    onClick={() => remove(n._id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

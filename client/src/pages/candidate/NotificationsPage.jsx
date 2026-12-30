import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Bell, Check, CheckCheck, Trash2, AlertCircle } from 'lucide-react';
import { notificationService } from '../../services/notificationService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { formatRelativeTime } from '../../utils/formatters';

export default function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true); setError('');
    try {
      const d = await notificationService.getNotifications({ limit: 100 });
      setItems(d?.notifications || (Array.isArray(d) ? d : []));
    } catch (err) { setError(getErrorMessage(err, 'Could not load notifications.')); }
    finally { setIsLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const unread = items.filter((n) => !n.isRead).length;

  const markRead = async (n) => {
    setBusyId(n.id);
    try {
      await notificationService.markAsRead(n.id);
      setItems((p) => p.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setBusyId(null); }
  };

  const markAll = async () => {
    setMarkingAll(true);
    try {
      await notificationService.markAllAsRead();
      setItems((p) => p.map((x) => ({ ...x, isRead: true })));
      toast.success('All notifications marked as read.');
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setMarkingAll(false); }
  };

  const remove = async (n) => {
    setBusyId(n.id);
    try {
      await notificationService.deleteNotification(n.id);
      setItems((p) => p.filter((x) => x.id !== n.id));
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setBusyId(null); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-ink-900">Notifications</h1>
          <p className="text-sm text-ink-500 mt-1">{unread ? `${unread} unread` : 'You are all caught up.'}</p>
        </div>
        {unread > 0 && <Button variant="secondary" icon={CheckCheck} isLoading={markingAll} onClick={markAll}>Mark all read</Button>}
      </div>

      {isLoading ? <SkeletonList count={4} />
        : error ? <EmptyState icon={AlertCircle} title="Could not load notifications" description={error} action={<Button onClick={load}>Try again</Button>} />
        : items.length === 0 ? <EmptyState icon={Bell} title="No notifications yet" description="Application updates, interview invites and job matches will show up here." />
        : (
          <div className="surface divide-y divide-cream-100 overflow-hidden">
            {items.map((n) => {
              const body = (
                <>
                  <p className="font-medium text-ink-900">{n.title}</p>
                  {n.message && <p className="text-sm text-ink-500 mt-0.5">{n.message}</p>}
                  <p className="text-xs text-ink-400 mt-1">{formatRelativeTime(n.createdAt)}</p>
                </>
              );
              return (
                <div key={n.id} className={`flex items-start gap-3 px-5 py-4 ${n.isRead ? '' : 'bg-forest-50/60'}`}>
                  {!n.isRead && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-rust-500" />}
                  <div className="min-w-0 flex-1">
                    {n.link ? <Link to={n.link} onClick={() => !n.isRead && markRead(n)} className="block hover:underline">{body}</Link> : body}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {!n.isRead && (
                      <button onClick={() => markRead(n)} disabled={busyId === n.id} aria-label="Mark read"
                        className="rounded-full p-2 text-ink-400 hover:bg-cream-100 hover:text-forest-600 disabled:opacity-50">
                        <Check className="w-4 h-4" />
                      </button>
                    )}
                    <button onClick={() => remove(n)} disabled={busyId === n.id} aria-label="Delete notification"
                      className="rounded-full p-2 text-ink-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
    </div>
  );
}

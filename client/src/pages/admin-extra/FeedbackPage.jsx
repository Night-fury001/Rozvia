import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { MessageSquarePlus, CheckCircle2, AlertCircle, Download, Trash2, Eye } from 'lucide-react';
import { adminExtraService } from '../../services/adminExtraService';
import api, { getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import Select from '../../components/ui/Select';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { formatDateTime } from '../../utils/formatters';

const STATUS_OPTIONS = [
  { value: 'NEW', label: 'New' },
  { value: 'READ', label: 'Read' },
  { value: 'RESOLVED', label: 'Resolved' },
];

function FeedbackImage({ item }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let objectUrl = '';
    let alive = true;
    api.get(`/admin/feedback/${item.id}/image`, { responseType: 'blob' })
      .then((res) => { if (alive) { objectUrl = URL.createObjectURL(res.data); setUrl(objectUrl); } })
      .catch(() => {});
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [item.id]);

  const download = async () => {
    try {
      const res = await api.get(`/admin/feedback/${item.id}/image?download=1`, { responseType: 'blob' });
      const objectUrl = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = item.imageName || 'feedback-image';
      a.click();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 2000);
    } catch (err) { toast.error(getErrorMessage(err, 'Could not download image.')); }
  };

  if (!url) return <p className="text-xs text-ink-400 mt-2">Loading image…</p>;
  return (
    <div className="mt-3">
      <a href={url} target="_blank" rel="noreferrer">
        <img src={url} alt={item.imageName || 'Feedback image'} className="max-h-64 rounded-xl border border-cream-300 object-contain bg-white" />
      </a>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => window.open(url, '_blank')}>
          <Eye className="h-4 w-4 mr-1" /> View full image
        </Button>
        <Button size="sm" onClick={download}>
          <Download className="h-4 w-4 mr-1" /> Download image
        </Button>
      </div>
    </div>
  );
}

export default function FeedbackPage() {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('');
  const [newCount, setNewCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setIsLoading(true); setError('');
    try {
      const d = await adminExtraService.getFeedback(status ? { status } : undefined);
      setItems(d?.feedback || []);
      setNewCount(d?.newCount || 0);
    } catch (err) { setError(getErrorMessage(err, 'Could not load feedback.')); }
    finally { setIsLoading(false); }
  }, [status]);
  useEffect(() => { load(); }, [load]);

  const setItemStatus = async (item, next) => {
    setBusyId(item.id);
    try {
      await adminExtraService.updateFeedback(item.id, { status: next });
      toast.success(`Marked ${next.toLowerCase()}.`);
      setItems((p) => (status && status !== next ? p.filter((x) => x.id !== item.id)
        : p.map((x) => (x.id === item.id ? { ...x, status: next } : x))));
      load();
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setBusyId(null); }
  };

  const remove = async (item) => {
    if (!window.confirm('Delete this feedback and its image?')) return;
    setBusyId(item.id);
    try {
      await adminExtraService.deleteFeedback(item.id);
      toast.success('Feedback deleted.');
      setItems((p) => p.filter((x) => x.id !== item.id));
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setBusyId(null); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-ink-900">
            Feedback {newCount > 0 && <Badge variant="amber">{newCount} new</Badge>}
          </h1>
          <p className="text-sm text-ink-500 mt-1">Feedback from everyone using the Feedback button, with their images.</p>
        </div>
        <Select placeholder="All statuses" containerClassName="w-44" value={status}
          onChange={(e) => setStatus(e.target.value)} options={STATUS_OPTIONS} />
      </div>

      {isLoading ? <SkeletonList count={4} />
        : error ? <EmptyState icon={AlertCircle} title="Could not load feedback" description={error} action={<Button onClick={load}>Try again</Button>} />
        : items.length === 0 ? (
          <EmptyState icon={MessageSquarePlus} title="No feedback yet"
            description={status ? 'No feedback with this status right now.' : 'When someone taps the Feedback button, it will show here.'} />
        ) : (
          <div className="space-y-3">
            {items.map((m) => (
              <div key={m.id} className="surface p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={m.status === 'RESOLVED' ? 'emerald' : m.status === 'READ' ? 'brand' : 'amber'}>{m.status}</Badge>
                  {m.category && <Badge>{m.category}</Badge>}
                  {m.rating ? <span className="text-sm text-amber-600">{'★'.repeat(m.rating)}{'☆'.repeat(5 - m.rating)}</span> : null}
                  <span className="text-xs text-ink-400">{m.createdAt && formatDateTime(m.createdAt)}</span>
                </div>
                <p className="text-sm text-ink-800 mt-2 whitespace-pre-wrap">{m.message}</p>
                <p className="text-xs text-ink-500 mt-2">
                  {[m.name, m.email, m.user?.email && m.user.email !== m.email ? `account: ${m.user.email}` : null, m.pageUrl]
                    .filter(Boolean).join(' · ')}
                </p>
                {m.hasImage && <FeedbackImage item={m} />}
                <div className="mt-3 flex flex-wrap gap-2">
                  {m.status === 'NEW' && (
                    <Button size="sm" variant="secondary" disabled={busyId === m.id} onClick={() => setItemStatus(m, 'READ')}>Mark read</Button>
                  )}
                  {m.status !== 'RESOLVED' && (
                    <Button size="sm" disabled={busyId === m.id} onClick={() => setItemStatus(m, 'RESOLVED')}>
                      <CheckCircle2 className="h-4 w-4 mr-1" /> Mark resolved
                    </Button>
                  )}
                  <Button size="sm" variant="danger" disabled={busyId === m.id} onClick={() => remove(m)}>
                    <Trash2 className="h-4 w-4 mr-1" /> Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
    </div>
  );
}

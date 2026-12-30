import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Mail, CheckCircle2, AlertCircle } from 'lucide-react';
import { adminExtraService } from '../../services/adminExtraService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import Select from '../../components/ui/Select';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { formatDateTime } from '../../utils/formatters';

const STATUS_OPTIONS = [
  { value: 'OPEN', label: 'Open' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'RESOLVED', label: 'Resolved' },
];

export default function ContactMessagesPage() {
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setIsLoading(true); setError('');
    try {
      const d = await adminExtraService.getContactMessages(status ? { status } : undefined);
      setMessages(d?.messages || d?.contactMessages || (Array.isArray(d) ? d : []));
    } catch (err) { setError(getErrorMessage(err, 'Could not load contact messages.')); }
    finally { setIsLoading(false); }
  }, [status]);
  useEffect(() => { load(); }, [load]);

  const resolve = async (m) => {
    setBusyId(m.id);
    try {
      await adminExtraService.updateContactMessage(m.id, { status: 'RESOLVED' });
      toast.success('Message marked resolved.');
      setMessages((p) => (status && status !== 'RESOLVED'
        ? p.filter((x) => x.id !== m.id)
        : p.map((x) => (x.id === m.id ? { ...x, status: 'RESOLVED' } : x))));
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setBusyId(null); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-ink-900">Contact messages</h1>
          <p className="text-sm text-ink-500 mt-1">Messages sent through the public contact form.</p>
        </div>
        <Select placeholder="All statuses" containerClassName="w-44" value={status}
          onChange={(e) => setStatus(e.target.value)} options={STATUS_OPTIONS} />
      </div>

      {isLoading ? <SkeletonList count={4} />
        : error ? <EmptyState icon={AlertCircle} title="Could not load messages" description={error} action={<Button onClick={load}>Try again</Button>} />
        : messages.length === 0 ? (
          <EmptyState icon={Mail} title="No contact messages"
            description={status ? 'No messages with this status right now.' : 'Nothing has come in through the contact form yet.'} />
        ) : (
          <div className="space-y-3">
            {messages.map((m) => {
              const resolved = m.status === 'RESOLVED';
              return (
                <div key={m.id} className="surface p-5">
                  <div className="flex flex-wrap items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-ink-900">{m.subject || m.name || 'Contact message'}</p>
                        <Badge variant={resolved ? 'emerald' : 'amber'}>{m.status || 'OPEN'}</Badge>
                      </div>
                      <p className="text-sm text-ink-500 mt-1.5 whitespace-pre-wrap">{m.message || m.body}</p>
                      <p className="text-xs text-ink-400 mt-2">
                        {[m.name, m.email && (
                          <a key="e" href={`mailto:${m.email}`} className="text-forest-700 hover:underline">{m.email}</a>
                        ), m.createdAt && formatDateTime(m.createdAt)].filter(Boolean)
                          .reduce((acc, part, i) => (i === 0 ? [part] : [...acc, ' · ', part]), [])}
                      </p>
                    </div>
                    {!resolved && (
                      <Button size="sm" variant="emerald" icon={CheckCircle2} isLoading={busyId === m.id}
                        onClick={() => resolve(m)}>Mark resolved</Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
    </div>
  );
}

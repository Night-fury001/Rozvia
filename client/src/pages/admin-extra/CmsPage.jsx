import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FileText, Pencil, AlertCircle } from 'lucide-react';
import { adminExtraService } from '../../services/adminExtraService';
import { getErrorMessage } from '../../utils/axiosInstance';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import TextArea from '../../components/ui/TextArea';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { formatDateTime, truncate } from '../../utils/formatters';

// Keys the site expects even if the API has not seeded them yet — editing
// one creates/updates it through PUT /admin/cms/:key.
const KNOWN_KEYS = [
  { key: 'faq', hint: 'Frequently asked questions shown on the help / FAQ page.' },
  { key: 'banner', hint: 'Announcement banner text shown across the site.' },
  { key: 'email-template-welcome', hint: 'Welcome email sent to new users.' },
  { key: 'email-template-job-alert', hint: 'Job alert email sent to candidates.' },
  { key: 'terms', hint: 'Terms of service page content.' },
  { key: 'privacy', hint: 'Privacy policy page content.' },
];

export default function CmsPage() {
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ title: '', body: '' });
  const [saving, setSaving] = useState(false);
  const [loadingItem, setLoadingItem] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true); setError('');
    try {
      const d = await adminExtraService.getCms();
      const list = d?.items || d?.contents || d?.cms || (Array.isArray(d) ? d : []);
      const byKey = new Map(list.map((i) => [i.key, i]));
      KNOWN_KEYS.forEach(({ key }) => { if (!byKey.has(key)) byKey.set(key, { key, title: '', body: '', isPlaceholder: true }); });
      setItems([...byKey.values()]);
    } catch (err) { setError(getErrorMessage(err, 'Could not load site content.')); }
    finally { setIsLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const openEdit = async (item) => {
    setEditing(item);
    setForm({ title: item.title || '', body: item.body || '' });
    if (item.isPlaceholder || item.body == null) {
      setLoadingItem(true);
      try {
        const d = await adminExtraService.getCmsItem(item.key);
        const full = d?.item || d?.content || d;
        if (full) setForm({ title: full.title || '', body: full.body || '' });
      } catch { /* not created yet — start blank */ }
      finally { setLoadingItem(false); }
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminExtraService.updateCmsItem(editing.key, { title: form.title.trim(), body: form.body });
      toast.success(`"${editing.key}" saved.`);
      setEditing(null);
      load();
    } catch (err) { toast.error(getErrorMessage(err, 'Could not save this content.')); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-ink-900">Site content</h1>
        <p className="text-sm text-ink-500 mt-1">Edit FAQ, banner, email templates and other managed content.</p>
      </div>

      {isLoading ? <SkeletonList count={4} />
        : error ? <EmptyState icon={AlertCircle} title="Could not load content" description={error} action={<Button onClick={load}>Try again</Button>} />
        : items.length === 0 ? <EmptyState icon={FileText} title="No content keys" description="No CMS content has been created yet." />
        : (
          <div className="grid gap-4 sm:grid-cols-2">
            {items.map((item) => {
              const hint = KNOWN_KEYS.find((k) => k.key === item.key)?.hint;
              return (
                <div key={item.key} className="surface p-5 flex flex-col">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-ink-900">{item.title || item.key}</p>
                    <Badge>{item.key}</Badge>
                    {item.isPlaceholder && <Badge variant="amber">Not set yet</Badge>}
                  </div>
                  <p className="text-sm text-ink-500 mt-1.5 flex-1">
                    {item.body ? truncate(item.body, 180) : hint || 'No content yet.'}
                  </p>
                  {item.updatedAt && <p className="text-xs text-ink-400 mt-2">Updated {formatDateTime(item.updatedAt)}</p>}
                  <div className="mt-4">
                    <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEdit(item)}>Edit</Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      <Modal isOpen={Boolean(editing)} onClose={() => setEditing(null)}
        title={editing ? `Edit "${editing.key}"` : ''} maxWidth="max-w-2xl">
        {editing && (
          <form onSubmit={submit} className="space-y-4">
            {loadingItem ? <SkeletonList count={2} /> : (
              <>
                <Input label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Heading shown with this content" />
                <TextArea label="Body" rows={12} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })}
                  placeholder="Content text. Plain text or Markdown, depending on where it is shown." />
              </>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" isLoading={saving} disabled={loadingItem}>Save content</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
